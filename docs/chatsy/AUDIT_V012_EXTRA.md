# CHATSY STUDIO v0.1.2 — Auditoría independiente EXTRA (MISIÓN 007)

> Certificación independiente de CHATSY STUDIO v0.1.2: reauditoría de A-01, M-01 a M-04, aislamiento de Cherry Cloud/CherryAI, conexiones externas, artefactos, validación funcional y evaluación preliminar de portabilidad.
> **Auditoría de solo lectura sobre el código y los artefactos.** No modifica código fuente, ejecutables ni artefactos oficiales; el único archivo creado en el repositorio es este informe.

| Campo | Valor |
|---|---|
| Fecha | 2026-12-19 |
| Repositorio | `C:\Azuara\Chatsy Studio` |
| Rama | `chatsy-development` |
| Commit de referencia auditado | `3cf9134f2b8aa681e63d3acac7eeaa71185cf068` (`3cf9134f2b`) |
| Línea base v0.1.1 | `41f07b3fe4c19803ee899b312f731cae632a918d` (`41f07b3fe4`); `d3d663a1dd` añadió `AUDIT_V011_EXTRA.md` |
| Commits MISIÓN 006 revisados | `ba6b6fb35a`, `d30d58c450`, `cd507ddb30`, `0a3645f4c2`, `06132510b4`, `3cf9134f2b` (6 commits, 146 archivos en el rango `d3d663a1dd..HEAD`) |
| Documentos obligatorios | `AUDIT_V011_EXTRA.md`, `CHERRY_FLASH_FEASIBILITY.md`, `CHANGELOG.md`, `CHATSY_STUDIO_BUILD_PROGRESS.md`, `SECURITY.md`, `IDENTITY.md`, `PROVIDERS_VALIDATION.md`, `LINUX_VALIDATION_ROG_ALLY_X.md` revisados. **`docs/chatsy/REMEDIATION_V012_NOVA.md` no existe** (documento obligatorio condicional). |
| Artefactos | `dist/` Windows x64 v0.1.2: setup, portable, blockmap, `latest.yml`, `SHA256SUMS.txt`, `win-unpacked/` (intactos; hashes revalidados al cierre) |
| Restricciones respetadas | Sin cambios de código, sin commits/push/releases, sin credenciales reales, sin desactivar Norton ni alterar controles de seguridad, sin declarar Linux estable, sin iniciar MISIÓN 008 |
| Único archivo creado | `docs/chatsy/AUDIT_V012_EXTRA.md` |

---

## 1. Resumen ejecutivo y dictamen

### 1.1 Dictamen

## **APPROVED WITH CONDITIONS**

**Alcance explícito del dictamen:**

| Ámbito | Resultado | Explicación |
|---|---|---|
| **Validación interna controlada — Windows x64 v0.1.2** | **APPROVED WITH CONDITIONS** | Las correcciones de la MISIÓN 006 cierran A-01, M-01, M-02, M-03, M-04, M-05, A-03, A-04, A-05 y B-03 con evidencia de código, pruebas y ejecución en vivo sobre `win-unpacked` en perfiles aislados. No se halló una regresión crítica nueva de seguridad ni de integridad. Persisten condiciones documentadas y hallazgos nuevos (uno MEDIUM de red/privacidad en el catálogo de Extensiones y el bloqueo de Norton al portable). |
| **Uso cotidiano del propietario (Windows x64)** | **APPROVED WITH CONDITIONS** | Utilizable en `win-unpacked` o instalado localmente, sin cuenta Cherry y con CHATSY HOME desconectado. Condiciones: no distribuir aún, revisar Norton antes de usar el portable (bloqueado en esta auditoría por `IDP.HELU.PSD11`), y decidir el aviso/opt-in del catálogo de Habilidades (`skills.cherryin.ai`). |
| **Distribución pública / release estable** | **NO APROBADA** | Continúan A-02 (sin firma Authenticode), A-06 (riesgos heredados), C-01 (Linux sin validar), N-01 (consulta externa a marketplace de habilidades y aviso de privacidad impreciso), N-02 (bloqueo Norton del portable), N-03/N-06 (residuos de identidad/enlaces/registro Linux) y pendientes de instalación/desinstalación/actualización en VM limpia y pruebas en vivo de proveedores con credenciales. |
| **Soporte Linux x64 estable** | **NO APROBADO / PENDIENTE (C-01)** | No hay artefactos Linux v0.1.2 ni evidencia de ejecución real en Ubuntu/ROG Ally X. `LINUX_VALIDATION_ROG_ALLY_X.md` sigue “PENDIENTE DE EJECUCIÓN REAL”. Además N-03 contradice la afirmación de registro exclusivo de `chatsy://` en Linux/AppImage. |

**Conteo de la reauditoría:** 0 hallazgos CRITICAL nuevos; 0 HIGH nuevos; 2 MEDIUM nuevos (N-01, N-02); 4 LOW nuevos (N-03 a N-06); 1 LOW heredado con evidencia nueva (N-07); observaciones informativas. De los hallazgos v0.1.1: cerrados A-01, M-01, M-02, M-03, M-04 (alcance original), M-05, A-03, A-04 (con notas), A-05, B-03; parcial B-04; abiertos/heredados C-01, A-02, A-06, B-01, B-02.

### 1.2 Qué se verificó de forma independiente

- **A-01 (avatar por URL):** `fetchRemoteBytes` con red privada bloqueada, DNS fijado, redirecciones revalidadas, límite en streaming, validación real de imagen con `file-type` + `sharp`; pruebas de seguridad y rechazo en vivo de loopback, metadatos, localhost, IP privada y `file://`.
- **M-01 (consentimiento):** casilla desmarcada al inicio; “Continuar sin configurar” sin marcarla deja `app.privacy.policy_version=""`; marcarla/desmarcarla no persiste hasta la acción; al aceptar y continuar se guarda `20261126` con `data_collection.enabled=false`; un consentimiento válido previo se conserva tras migración.
- **M-02/M-03 (defaults CherryAI e independencia):** sin fallback a `cherryai::qwen` en nombres automáticos; seeder que limpia preferencias, asistente y agentes heredados; defaults independientes sin cascada en ajustes normales; defaults `null` en perfil nuevo; migración real de perfil heredado verificada.
- **M-04 (identidad):** prompts/textos residuales señalados en v0.1.1 corregidos; sin “Cherry Studio/Cherry Support” en los recursos de asistentes ni en prompts activos revisados.
- **Aislamiento Cherry Cloud/CherryAI:** `@cherryinternal/accounts-portal` eliminado de `package.json`, `pnpm-lock.yaml`, `node_modules` y `app.asar`; servicios fuera del registro; proveedores `cherryai`/`cherryai-subscription` fallan cerrados; IPC y UI inertes; deep link `cherry-cloud` ignorado; actualizador y catálogo remoto heredados desactivados.
- **Red:** observación en vivo de 91.7 s (perfil nuevo, `win-unpacked`), 49.6 s (perfil migrado con proxy bloqueante), 35.0 s (relanzamiento con pestaña Extensiones restaurada) y sesión de consentimiento; NetLog, proxy local y sondeo `netstat` del árbol de procesos. Se detectó tráfico externo al abrir la pestaña **Extensiones → Descubrir** (N-01) y una petición de diccionario cancelada en NetLog (N-04), no observada como conexión TCP.
- **Artefactos:** SHA-256/SHA-512, metadatos, Authenticode, `app.asar` interno (20,099 entradas), correspondencia con `out/` (4,654/4,654 archivos), reproducción bit a bit de `out/` desde HEAD y extracción del `app.asar` embebido en setup y portable (SHA-256 idéntico al de `win-unpacked`).
- **Build y pruebas:** `pnpm build` exit 0 con typecheck del workspace; `oxlint --deny-warnings` exit 0; checks CHATSY OK; 1,591 pruebas dirigidas en verde y 3 fallos de aserción localizada preexistentes en `guardRules.test.ts`.
- **Portabilidad:** inspección de solo lectura de rutas, `CHERRY_HOME` (`~/.chatsy-studio`), binarios copiados fuera del portable, credenciales ligadas a `safeStorage`/DPAPI, SQLite/WAL, rutas absolutas y dependencias del instalador/portable.

---

## 2. Metodología, alcance y límites

### 2.1 Verificado directamente

| Actividad | Herramienta / evidencia | Resultado |
|---|---|---|
| Estado Git y commits | `git status`, `git log`, `git diff --stat d3d663a1dd..HEAD` | **PASS** — rama `chatsy-development`, HEAD `3cf9134f2b`, árbol limpio antes de este informe; 146 archivos cambiados en el rango |
| Revisión estática del código MISIÓN 006 | Lectura de `profile.ts`, `remoteFetch.ts`, `remoteUrlSafety.ts`, `OnboardingPage.tsx`, seeders, `TopicNamingService.ts`, `useModel.ts`, `resolve.ts`, `aiGeneration.ts`, `config.ts`, `cherryai.ts`, `cherryCloud.ts`, `serviceRegistry.ts`, `ProtocolService.ts`, `MainWindowService.ts`, `WebviewService.ts`, `ProxyService.ts`, `OfficialAnnouncementService.ts`, `AppUpdaterService.ts`, `ProviderRegistryUpdaterService.ts`, `RegionService.ts`, `DesktopRegionService.ts`, `legacyUpgradeGate.ts`, `cherrySkillMarketplace.ts`, `SkillSubscriptionService.ts`, `pathRegistry.ts`, `deviceIdentity.ts`, `localAgentCredentials.ts`, entre otros | **PASS** |
| Build reproducible | `pnpm build` (Node 26.15.0 / pnpm 12.6.0) con log en scratchpad; comparación SHA-256 de los 4,665 archivos de `out/` antes/después | **PASS** — exit 0; `out/` idéntico bit a bit (4,665/4,665 hashes iguales); incluye typecheck de todo el workspace |
| Lint | `pnpm exec oxlint --deny-warnings` | **PASS** — exit 0 (aviso informativo de `@shadcn/lint` sobre `components.json`, no bloqueante) |
| Checks CHATSY | `pnpm chatsy:i18n:check`, `chatsy:branding:check`, `chatsy:providers:check`, `build:builtin-knowledge:check`, `chatsy:artifacts:check` | **PASS** — 7,775/425 claves; 46 assets/19 recursos; 70 proveedores/43 OpenAI-compatible; 14 marcadores prohibidos ausentes; 20,099 entradas y 4,553 archivos de texto inspeccionados |
| Pruebas main | 26 archivos (MISIÓN 006 + duplicado + empaquetado) | **PASS parcial** — 25 archivos / 1,207 pruebas en verde; 3 fallos en `guardRules.test.ts` por aserción en inglés con app en es-MX (preexistente); 1 omitida |
| Pruebas renderer | 14 archivos (onboarding, defaults, avisos, cherryCloud inertes, proveedores, modelos, duplicado de menú) | **PASS** — 271/271 |
| Pruebas scripts | `scripts/__tests__/desktop-packaging.test.ts` | **PASS** — 6/6 |
| Pruebas duplicado | `TopicService.test.ts`, `topics.test.ts` | **PASS** — 107/107 |
| Ejecución en vivo (Windows x64) | Copia de `dist/win-unpacked` en scratchpad, perfil aislado con `USERPROFILE`/`APPDATA`/`LOCALAPPDATA`/`TEMP` propios; CDP por `--remote-debugging-port`; capturas y consultas SQLite | **PASS** — arranque, bienvenida, consentimiento, perfil, avatar, migración, duplicado, ajustes, sin cuenta Cherry, sin CHATSY HOME |
| Observación de red | `--log-net-log` + `--net-log-capture-mode=Everything`, proxy HTTP local que devuelve 502, sondeo `netstat -ano -p tcp` del árbol de procesos cada ~0.9 s (árbol refrescado cada ~2.5 s) | **PASS con hallazgos** — ver sección 4 |
| Artefactos oficiales | Hashes, Authenticode, metadatos, `app.asar`, extracción de `app.asar` embebido en setup/portable con `7za.exe` de caché local de electron-builder | **PASS** — `dist/` no fue modificado |
| Portabilidad | Inspección estática de rutas y observación de archivos escritos en el perfil aislado | **PASS (evaluación)** — ver sección 8 |

### 2.2 Límites y cosas no realizadas

- **Portable ejecutable: BLOCKED por Norton.** Al copiar el portable de 0.1.2 a un directorio temporal y lanzarlo, Norton (Protección conductual) bloqueó el archivo como `IDP.HELU.PSD11` el 19/12/2026 16:29–16:30. No se desactivó Norton, no se crearon exclusiones ni se reintentó el portable. La copia temporal no se volvió a ejecutar; el ejecutable oficial de `dist/` permaneció intacto (hash revalidado al cierre).
- **Instalador NSIS, desinstalación, actualización y VM limpia Windows: NOT TESTED / BLOCKED.** No se ejecutó el instalador para no modificar el sistema del propietario. Se verificaron hashes, metadatos y el paquete embebido, no el flujo de instalación.
- **Linux x64 real: NOT TESTED / BLOCKED (C-01).** No hay entorno Ubuntu/ROG Ally X ni artefactos Linux v0.1.2.
- **Proveedores en vivo con credenciales (CHATSY HOME, Command Code, OpenCode, CherryIN): NOT TESTED.** No se usaron credenciales reales ni se probó streaming real.
- **Webviews restringidas en vivo: NOT TESTED** (se validaron por código y pruebas unitarias `WebviewService`/`MainWindowService`, y se comprobó ausencia de archivos `.bdic` y de conexiones automáticas; no se abrió una webview restringida real).
- **Proxy inicial:** el primer pase en vivo usó `--proxy-server` en la línea de comandos, pero `ProxyService.onReady` aplicó la preferencia `app.proxy.mode='system'` en `whenReady` y sobrescribió el proxy de Chromium; por eso las conexiones directas a Extensions pudieron establecerse. Los pases posteriores fijaron en el perfil aislado `app.proxy.mode='custom'` y `app.proxy.url='http://127.0.0.1:<puerto>'`, confirmando en logs `apply proxy: fixed_servers ...` y bloqueo efectivo (0 conexiones externas en `netstat`; intentos registrados por el proxy local). Esto se documenta como limitación metodológica y no se declara ausencia absoluta de conexiones externas.
- **No se ejecutó la app con credenciales ni se contactaron APIs de autenticación Cherry.** Las conexiones externas observadas fueron GET públicos del catálogo de Habilidades y avatares de GitHub, más reportes NEL de Cloudflare, sin cabeceras de autenticación ni datos de perfil.
- **No se emite asesoría legal formal.** Las observaciones de licencias/atribuciones son técnicas y documentales.
- **`docs/chatsy/REMEDIATION_V012_NOVA.md` no existe.** La evidencia de remediación de NOVA está dispersa en `CHATSY_STUDIO_BUILD_PROGRESS.md`, `CHANGELOG.md`, `SECURITY.md` y los commits; no hay matriz independiente de remediación firmada por NOVA.

---

## 3. Estado de los hallazgos anteriores (v0.1.1 → v0.1.2)

| Hallazgo v0.1.1 | Gravedad original | Estado en v0.1.2 | Clasificación de verificación | Evidencia independiente |
|---|---|---|---|---|
| **C-01** Linux x64 sin artefactos ni validación real | CRITICAL | **Abierto** | **PREEXISTING ISSUE / BLOCKED** | `LINUX_VALIDATION_ROG_ALLY_X.md:3` sigue pendiente; `dist/` solo contiene Windows x64 0.1.2; no se ejecutó Linux. |
| **A-01** Importación de avatar por URL (SSRF/DoS/MIME falso) | HIGH | **Cerrado** | **PASS** | `src/main/ipc/handlers/profile.ts` usa `sanitizeRemoteUrl` + `fetchRemoteBytes({allowPrivateNetwork:false, maxBytes:10MB, maxRedirects:3, timeoutMs:15000})`, rechaza `content-encoding` no identity, detecta MIME real con `file-type`, valida dimensiones/decodificación con `sharp` (`limitInputPixels: 40M`); pruebas `profile.test.ts` en verde; en vivo `profile.fetch_avatar_url` devolvió `Avatar URL destination is not allowed` para loopback/metadatos/localhost/IP privada y `Avatar URL must use http or https` para `file://` (también en `app-error` log). |
| **A-02** Artefactos Windows sin firma Authenticode | HIGH | **Abierto** | **PREEXISTING ISSUE / FAIL (firma)** | `Get-AuthenticodeSignature`: setup, portable y `CHATSY STUDIO.exe` = `NotSigned`. |
| **A-03** Metadatos heredados de Cherry | HIGH | **Cerrado** | **PASS** | `package.json` y `app.asar/package.json`: `name=chatsy-studio`, `version=0.1.2`, `author=CHATSY STUDIO`, `license=AGPL-3.0-or-later`, `homepage=https://github.com/doc-haz/chatsy-studio`; setup/portable/ejecutable con `ProductName=CHATSY STUDIO`, `CompanyName=CHATSY STUDIO`, `LegalCopyright=Copyright © 2026 CHATSY STUDIO`; `product-manifest.json` con `package.name=chatsy-studio` y homepage de `doc-haz`; `electron-builder.yml` con `maintainer: CHATSY STUDIO <noreply@chatsy.studio>`. |
| **A-04** Actualizador/legado residual | HIGH | **Cerrado con notas** | **PASS con observación** | `publish: []`, scripts con `--publish never`, `after-pack.js` elimina `app-update.yml`/blockmap, `release-history.json` excluido y verificado ausente en `win-unpacked`, `app.asar` y listados de setup/portable; `RELEASE_HISTORY_URL` en `updates.chatsy.invalid`; `runLegacyUpgradeGate` solo recupera bandeja local; `latest.yml` sigue generándose en `dist/` pero la app no lo consume; `regionService`/`DesktopRegionService` resuelven localmente. Notas: queda `builder-effective-config.yaml` obsoleto en `dist/` (no empaquetado) y código muerto de relay/legado. |
| **A-05** Retirada comercial incompleta | HIGH | **Cerrado** | **PASS** | `@cherryinternal/accounts-portal` ausente de `package.json`, `pnpm-lock.yaml`, `node_modules` y `app.asar`; `CherryCloudService`, `CherryCloudNotificationService`, `OfficialRelayAccessService` fuera de `serviceRegistry`; `cherryai`/`cherryai-subscription` lanzan `ModelUnavailableError` en `config.ts`; handlers `cherry_cloud.*` inertes/sin sesión; `CherryCloudModelSelector` reducido a `ModelSelector`, `useCherryCloudModelSelectorData` sin SWR/red, `AccountSignOutButton` devuelve `null`, `UserAccountPanel` sin login/ofertas; `ui.model_selector.cherryai_pinned` por defecto `false`; en vivo IPC: `login.start`/`subscription.start` → `CHERRY_CLOUD_LOGIN_SERVICE_UNAVAILABLE`; `public_plans.get` → `plans: []`; `models.sync` → listas vacías; `status.get` → `signed-out`; `default_model.adopt` → `false`. |
| **A-06** Riesgos heredados para distribución pública | HIGH | **Abierto/documentado** | **PREEXISTING ISSUE** | `docs/chatsy/SECURITY.md:99-110`: credenciales de proveedores en SQLite en claro, secretos de cliente en renderer, `safeStorage` Linux `basic_text`, CORS abierto del Unified Gateway, broadcast de deep links desconocidos, backups sin cifrar, DSN Sentry heredado. Sin cambios en v0.1.2. |
| **M-01** Consentimiento de privacidad premarcado | MEDIUM | **Cerrado** | **PASS** | `OnboardingPage.tsx` inicializa `privacyAccepted` según consentimiento vigente (falso en perfil nuevo) y solo persiste `policy_version` con acción afirmativa; prueba en vivo: estado inicial `aria-checked="false"`/`unchecked`; “Continuar sin configurar” sin marcar dejó `policy_version=""` y `data_collection.enabled=false`; marcar/desmarcar no persistió; volver a marcar y continuar guardó `policy_version="20261126"`; perfil migrado con `20261126` conservó su valor y no mostró onboarding. Pruebas `OnboardingPage.test.tsx` y `preferenceSeeder.test.ts` en verde. |
| **M-02** Fallback residual CherryAI y modelos de agentes | MEDIUM | **Cerrado** | **PASS** | `TopicNamingService.ts:436-458` ya no usa `CHERRYAI_DEFAULT_UNIQUE_MODEL_ID`; si no hay modelo usable omite el renombrado con aviso controlado; `CherryAiDefaultModelSeeder` v3 limpia preferencias, `assistant.modelId` y `agent.model` iguales a `cherryai::qwen`, preservando proveedores/modelos opcionales ajenos; pruebas `cherryaiDefaultModelSeeder.test.ts` y `TopicNamingService.test.ts` en verde; perfil migrado en vivo: 8 preferencias de modelo `null`, asistente y 2 agentes `model=null`, filas `cherryai`/`cherryai::qwen` legadas preservadas, nombres/avatares migrados a CHATSY. |
| **M-03** Defaults “independientes” con cascada/fallback | MEDIUM | **Cerrado con observación** | **PASS con observación LOW** | `useModel.ts`: `setDefaultModel` solo cascada si `options.forceCascade`; único uso de `autoFillEmptyModels` en `OnboardingPage.tsx` (cascada explícita de onboarding); `resolve.ts` ya no cae a `chat.default_model_id`; `aiGeneration.ts` `fetchMessagesSummary`/`fetchNoteSummary` usan solo `readQuickModel()`; pruebas `useModel.test.ts`, `resolve.test.ts`, `aiGeneration.test.ts` en verde (271/271 renderer); perfil nuevo en vivo con 8 defaults `null`. Observación: `TopicNamingService` aún usa `chat.default_model_id` como respaldo cuando `feature.quick_assistant.model_id` está vacío (comportamiento cubierto por prueba explícita); no es cascada de ajustes pero debe decidirse si se quiere independencia estricta también en tareas utilitarias. |
| **M-04** Identidad residual en prompts/textos fuera de i18n | MEDIUM | **Cerrado (alcance señalado) con hallazgos nuevos de enlaces** | **PASS (prompts) / PASS con observación** | Corregidos: `genUi.ts` (“CHATSY STUDIO's design-system components”), `durableSandbox.ts` (“CHATSY STUDIO asks the user…”), `useProfileStarters.ts` (prompts CHATSY + `AGENT_SUGGESTIONS_VERSION = 3`), `autoConfigure.ts`, `AgentEditDialog.tsx` fallback “CHATSY Support”, `userDataSqliteGuard.ts` (“CHATSY STUDIO user data”), mensajes visibles de `LegacyBackupManager`; recursos de asistentes sin “Cherry Studio/Cherry Support”; `es-MX`/`en-US` sin cadenas visibles de identidad Cherry en UI activa (salvo `provider.cherryai` y claves muertas). **Quedan enlaces visibles de Ayuda/Acerca de a CherryHQ/CherryAI y README/PRIVACY upstream** (ver N-06). |
| **M-05** Catálogo remoto CherryHQ automático | MEDIUM | **Cerrado** | **PASS** | `ProviderRegistryUpdaterService`: `CHATSY_REMOTE_CATALOG_ENABLED=false`, `REGISTRY_URL_GITHUB`/`REGISTRY_URL_GITCODE` vacíos, `builtinEndpoints()` devuelve `[]`, `onReady`/`check`/`fetchAndValidate` retornan sin red; pruebas `ProviderRegistryUpdaterService.test.ts` en verde; en vivo (perfil nuevo y migrado) sin peticiones a `raw.githubusercontent.com/CherryHQ` ni `raw.gitcode.com`; NetLog no las muestra. **Nota:** el catálogo de Habilidades (`skills.cherryin.ai`) es otra ruta y sí genera red al abrir Extensiones (N-01). |
| **B-01** Idioma preferido 80 vs 50 | LOW | **Abierto** | **PREEXISTING ISSUE** | No modificado en v0.1.2; `CHANGELOG.md:42` y `SECURITY.md` lo reconocen abierto. |
| **B-02** Escape de `<user_profile>`/etiquetas en inglés | LOW | **Abierto** | **PREEXISTING ISSUE** | No modificado en v0.1.2; solo aplica con `app.user.profile_context_enabled=true` (por defecto `false` verificado en vivo). |
| **B-03** `CHATSY_VERSION` obsoleta | LOW | **Cerrado** | **PASS** | `src/shared/utils/constants.ts:6`: `CHATSY_VERSION = '0.1.2'`; `CHATSY_UPSTREAM_VERSION = '2.2.8'`. |
| **B-04** Cobertura de pruebas | LOW | **Parcial** | **PASS parcial** | Nuevas pruebas de SSRF, consentimiento, aislamiento Cherry Cloud, seeder de anuncios, empaquetado, updater, región, spellcheck y renderer; siguen faltando E2E, VM limpia, Linux real, proveedores con credenciales y la suite main no queda 100% verde por 3 aserciones localizadas preexistentes en `guardRules.test.ts`. |

---

## 4. Reauditoría detallada de A-01 y M-01 a M-04

### 4.1 A-01 — Importación remota de avatares: **PASS**

- **Implementación:** `fetchAvatarFromUrl` normaliza con `sanitizeRemoteUrl` (solo `http/https`, sin credenciales, bloquea literales locales/privados), llama a `fetchRemoteBytes` con `allowPrivateNetwork:false`, `maxBytes:10 MiB`, `maxRedirects:3`, `timeoutMs:15000`; rechaza `content-encoding` distinto de `identity`; valida firma de archivo con `fileTypeFromBuffer` (solo PNG/JPEG/WebP/GIF), dimensiones y decodificación real con `sharp` (`limitInputPixels: 40,000,000`, `failOn:'error'`); devuelve errores sanitizados sin filtrar hosts/URLs internas.
- **`remoteFetch.ts`:** resuelve DNS y fija la conexión al resultado validado (`lookup` personalizado, `agent:false`), revalida cada redirección mediante llamada recursiva a `fetchRemoteResponse` → `resolveRemoteFetchUrl`, limita bytes por `content-length` y en streaming, y maneja abortos/timeout.
- **Pruebas:** `src/main/ipc/handlers/__tests__/profile.test.ts` ampliado (+175 líneas) con casos de URL inválida, esquema, credenciales, loopback/localhost/IP privada/IPv6/NAT64, DNS privado, redirecciones, tamaño excedente, MIME falso, timeout, imagen válida y no fuga de secretos. Ejecutado dentro del lote main: **PASS**.
- **En vivo:** en `win-unpacked` con perfil aislado, las llamadas IPC `profile.fetch_avatar_url` para `http://127.0.0.1:3000/avatar.png`, `http://169.254.169.254/latest/meta-data/`, `http://localhost:3000/avatar.png`, `http://192.168.1.10/avatar.png` respondieron en sobre IPC `{ok:false,error:{message:"Avatar URL destination is not allowed"}}`; `file:///C:/Windows/win.ini` respondió `Avatar URL must use http or https`; el log `app-error.2026-12-19.log` contiene exactamente esos rechazos, sin peticiones de red a destinos bloqueados.
- **Regresión:** sin hallazgos; `profile.fetch_avatar_url` no usa ya el `fetch` global.

### 4.2 M-01 — Consentimiento afirmativo de privacidad: **PASS**

- Código: `hasStoredPrivacyConsent` deriva de `policyVersion === LATEST_PRIVACY_POLICY_VERSION`; `privacyAccepted` arranca en ese valor (falso en instalación nueva); `updatePrivacyAcceptance(false)` limpia `policy_version` y `data_collection_enabled`; `persistPrivacyChoice` solo escribe `policy_version` si `privacyAccepted` es verdadero.
- En vivo (perfil nuevo): estado inicial `aria-checked="false"`/`unchecked`, `policy_version=""`, `data_collection.enabled=false`; clic en casilla → `checked` pero `policy_version` sigue `""`; segundo clic → `unchecked`; tercer clic → `checked`; “Continuar sin configurar” → `policy_version="20261126"`, `data_collection.enabled=false`, `provider_setup.status="skipped"`. En el primer pase en vivo, omitir la casilla y pulsar “Continuar sin configurar” dejó `policy_version=""`.
- Perfil migrado con `policy_version="20261126"` conservó el valor y no se mostró onboarding; no se renovó ni borró automáticamente.
- Pruebas: `OnboardingPage.test.tsx`, `preferenceSeeder.test.ts`, `userProfileContext.test.ts` en verde.

### 4.3 M-02 — Eliminación de dependencias CherryAI en modelos: **PASS**

- `TopicNamingService.resolveNamingModelId()` devuelve `null` y registra aviso si no hay modelo usable; ya no importa ni retorna `CHERRYAI_DEFAULT_UNIQUE_MODEL_ID`. Pruebas actualizadas cubren quick vacío → default, quick inválido → omite, quick inexistente → omite, ambos ausentes → omite.
- `CherryAiDefaultModelSeeder` (revisión 3) limpia solo coincidencias exactas `cherryai::qwen` en las 8 claves de preferencia, `assistant.modelId` y `agent.model`; no toca otros valores ni proveedores opcionales.
- Prueba en vivo de perfil heredado (simulado v0.1.1): preferencias `cherryai::qwen` → `null` (8/8), `assistant.model_id` → `null`, `agent.model` → `null` en los dos agentes integrados, proveedor/modelo legados `cherryai`/`cherryai::qwen` preservados sin cambios, journals de seeder actualizados y logs `Seed "cherryaiDefaultModel" applied`.
- **Observación LOW:** `resolveNamingModelId()` conserva el respaldo de `chat.default_model_id` cuando `feature.quick_assistant.model_id` está vacío (prueba explícita “uses the chat default model when the quick model preference is empty”). No es el fallback CherryAI eliminado, pero conviene decidir si contradice la independencia estricta de categorías.

### 4.4 M-03 — Independencia efectiva de defaults: **PASS con observación**

- `useModel.ts`: `setDefaultModel` solo actualiza `chat.default_model_id`; la cascada a quick/translate existe únicamente si se pasa `forceCascade`; el único llamador con `forceCascade` es `ModelSettings` cuando `autoFillEmptyModels` es verdadero, prop usada solo por `OnboardingPage.tsx`.
- `resolve.ts`: `readQuickModel` y `readTranslateModel` leen su propia preferencia y devuelven `undefined` si no existe; no hay `?? chat.default_model_id`.
- `aiGeneration.ts`: resumen de mensajes y de nota usan exclusivamente `readQuickModel()`; no caen al modelo de chat.
- Pruebas: `useModel.test.ts` (cascada solo con `forceCascade`), `resolve.test.ts`, `aiGeneration.test.ts` y `ModelSettings.test.tsx` en verde; perfil nuevo en vivo con `chat.default_model_id`, quick, translate, reasoning, code, vision, embedding y paintings en `null`.
- **Observación LOW:** el renombrado automático de temas (`TopicNamingService`) sigue usando el modelo de chat como respaldo cuando quick está vacío (ver 4.3); documentarlo o alinearlo si se busca independencia total.

### 4.5 M-04 — Identidad residual: **PASS en prompts; observación por enlaces**

- Verificados en código y pruebas los 7 puntos señalados en `AUDIT_V011_EXTRA.md` y el manifiesto de agentes; no quedan “Cherry Studio/Cherry Support” en los prompts activos revisados ni en `resources/builtin-agents` (contenidos no JSON).
- `useProfileStarters` incrementó `AGENT_SUGGESTIONS_VERSION` a `3` para invalidar caché.
- Quedan referencias visibles/legales fuera del alcance de M-04: enlaces de Ayuda/Acerca de a sitios CherryHQ/CherryAI (N-06), README/PRIVACY upstream y claves i18n de suscripción/Cherry Cloud sin uso en otros 17 locales.

---

## 5. Aislamiento de Cherry Cloud / CherryAI y cumplimiento

| Requisito | Resultado | Evidencia |
|---|---|---|
| Ausencia de autenticación comercial implícita | **PASS** | `CherryCloudService`/notificaciones/relay fuera de `serviceRegistry`; `portalSignIn` lanza `cherry_cloud_disabled`; handlers `cherry_cloud.*` inertes; UI de login/ofertas/cuotas/suscripciones neutralizada; onboarding solo ofrece CHATSY HOME, configurar proveedores o continuar; en vivo `login.start`/`subscription.start` fallan con `CHERRY_CLOUD_LOGIN_SERVICE_UNAVAILABLE`, `public_plans.get` vacío, `status.get` `signed-out`. `cherry_cloud.subscription.start` sigue registrado pero devuelve error inerte. |
| Ausencia de consultas automáticas innecesarias | **PASS parcial / N-01** | Arranque nuevo, idle, ajustes, selector de modelos, agentes, actualizador y notificaciones: 0 conexiones externas en `netstat` y 0 peticiones al proxy en el pase con proxy custom. **Excepción:** abrir Extensions → Descubrir consulta `skills.cherryin.ai` y GitHub/avatares; si la pestaña Extensiones queda activa, esas consultas se repiten en el siguiente arranque (N-01). NetLog registra una `URL_REQUEST` de diccionario cancelada al inicio sin conexión (N-04). |
| Ausencia de credenciales privadas de CherryHQ | **PASS en artefactos / N-05 en repo** | `chatsy:artifacts:check` y escaneo propio: 0 coincidencias de `@cherryinternal/accounts-portal`, `community_desktop`, `/accounts-portal/v1/enter`, `config.cherry-ai.com`, `cloud.cherryai.com`, `MAIN_VITE_CHERRYAI_CLIENT_SECRET`, `MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET`, sufijo `GvI6…`, dominios de IP y mirrors CherryHQ en `app.asar`/ejecutables. No hay `.env` en el repo. **Residual (N-05):** el literal del sufijo heredado `GvI6…` existe en `scripts/chatsy/check-chatsy-artifacts.mjs` y `cherryCloudIsolation.test.ts` (no empaquetado); los workflows `.github/workflows/{release,preview-release,nightly-build}.yml` aún pasan `secrets.MAIN_VITE_CHERRYAI_CLIENT_SECRET` y `secrets.MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET` como variables de entorno y `scripts/release/js-bundle-cache.js` las lista; `src/main/env.d.ts` conserva tipos de orígenes Cloud. El código actual no las lee, pero deben retirarse por higiene. |
| Exclusión efectiva de `@cherryinternal/accounts-portal` | **PASS** | `package.json`, `pnpm-lock.yaml` y `node_modules/@cherryinternal` sin el paquete; `app.asar` (20,099 entradas) sin rutas `@cherryinternal`/`accounts-portal`; `out/main/main.js` y artefactos sin `community_desktop` ni `/accounts-portal/v1/enter`; `portalSignIn.ts` sustituido por stub local sin importar el SDK. |
| Ausencia de suplantación del cliente oficial | **PASS** | Sin `X-Client-ID: cherry-studio` ni HMAC de CherryAI en código activo (`cherryai.ts` exige credenciales explícitas; `generateSignature`/`generateDiagnosticUploadHeaders` lanzan “not configured”; `config.ts` bloquea `cherryai`/`cherryai-subscription` con `ModelUnavailableError`); sin `community_desktop`; sin login Cherry en UI; `.github` aún referencia nombres de secretos (N-05), no valores. |
| Ausencia de actualizaciones automáticas hacia Cherry Studio | **PASS con nota** | `CHATSY_APP_UPDATES_ENABLED=false`; `RELEASE_HISTORY_URL` en `.invalid`; `queryUpdateAvailability` → `unsupported` sin red; `app-update.yml`/blockmap eliminados tras empaquetar; `release-history.json` excluido; `publish: []`; scripts con `--publish never`; `builtinEndpoints()` vacío; `ProviderRegistryUpdaterService` apagado; `legacyUpgradeGate` sin descarga/instalación; `latest.yml` se genera en `dist/` pero la app no lo consume. En vivo: clic en “Comprobar actualizaciones” no generó red. Nota: `dist/builder-effective-config.yaml` obsoleto conserva configuración antigua (no empaquetado). |
| Preservación de licencias y atribuciones legales | **PASS con observación N-07** | `LICENSE` AGPL-3.0 presente; `app.asar` conserva 66 entradas de licencias/avisos de terceros y recursos empaquetados (`resources/licenses/ui`, `pi-acp/LICENSE`, `computer-use/LICENSE`); atribuciones de Cherry Studio conservadas en `IDENTITY.md` y código. **N-07 (preexistente):** `after-pack.js` elimina `LICENSE.electron.txt` y `LICENSES.chromium.html` en Windows y `electron-builder.yml` excluye patrones `LICENSE`/`NOTICE` de `node_modules`; requiere revisión legal antes de distribución pública. `package.json` declara `AGPL-3.0-or-later` mientras `LICENSE`/`README.md` dicen AGPL-3.0. |
| Independencia de proveedores legítimos | **PASS** | 70 proveedores presentes; 43 OpenAI-compatible; Command Code y OpenCode con presets/ACP intactos; `chatsy-home` editable y habilitado con `http://localhost:3000/v1`; CherryIN (`cherryin`) sigue opcional y deshabilitado por defecto; proveedores externos no fueron eliminados; pruebas `config.test.ts`, `ProviderList`, `ModelSettings` y `chatsy:providers:check` en verde. |

**Cherry Flash:** confirmado como descartado del proyecto actual. No hay SDK de accounts-portal, ni flujos de login/planes/cuotas/suscripción Cherry Cloud activos, ni modelos gestionados que funcionen; el documento `CHERRY_FLASH_FEASIBILITY.md` permanece como antecedente con dictamen “TÉCNICAMENTE VIABLE, AUTORIZACIÓN PENDIENTE” y no contradice el aislamiento. Persisten restos de código muerto (`CherryCloudService.ts`, `CherryCloudNotificationService.ts`, `OfficialRelayAccessService.ts`, `cloudOrigin.ts`, `CherryCloudModelSelector` wrapper, hooks de cuota) y hosts `cherry-studio-relay.cherryai.com(.cn)` en el bundle por `RemoteAccessService`/UI de conexiones, aunque el servicio de relay oficial no está registrado y no hay ruta activa que los use automáticamente. `OfficialAnnouncementService` sigue registrado pero solo consulta `api.cherry-ai.com/api/announcements` si el usuario activa `app.notification.center.official.enabled` (por defecto `false` y seeder lo desactiva en perfiles heredados). `CherryInModelSyncService` solo actúa si el usuario habilita `cherryin`.

---

## 6. Auditoría de conexiones externas

### 6.1 Metodología

- **Aislamiento:** perfiles en `C:\Users\doc_haz\AppData\Local\Temp\opencode\audit-v012\...` con `USERPROFILE`, `HOME`, `APPDATA`, `LOCALAPPDATA`, `TEMP`/`TMP` propios y directorios `AppData\Roaming`, `AppData\Local`, `AppData\Local\Temp` creados bajo ese `USERPROFILE` (necesario para que Electron resuelva `appData`). No se tocó el perfil real del propietario ni `dist/`.
- **Ejecución:** copia de `dist/win-unpacked` (SHA-256 de los archivos verificada contra el original) con `--remote-debugging-port`, `--log-net-log=<perfil>/netlog.json --net-log-capture-mode=Everything` y proxy local que devuelve 502.
- **Primer pase (perfil nuevo, `live-new-profile`):** se pasó `--proxy-server`, pero `ProxyService.onReady` aplicó `app.proxy.mode='system'` y lo reemplazó; el tráfico de Extensions salió directo. Evidencia independiente: NetLog + `netstat` por árbol de procesos (poll ~0.9 s, árbol refrescado ~2.5 s). Duración observada **91.7 s** (95.7 s hasta cierre).
- **Pases posteriores (proxy propio):** se sembró en el perfil aislado `app.proxy.mode='custom'` y `app.proxy.url='http://127.0.0.1:<puerto>'`; los logs de la app confirman `apply proxy: fixed_servers http://127.0.0.1:...` y el proxy local recibió los intentos (`CONNECT`), bloqueándolos con 502. `netstat` no registró conexiones externas directas.
- **Duración:** perfil nuevo 91.7 s; perfil migrado 49.6 s; relanzamiento con pestaña Extensiones restaurada 35.0 s; consentimiento ~10 s; además de observación pasiva inicial de 15 s en el sondeo previo. Supera los 42 s reportados por NOVA y cubre más acciones.
- **Limitación:** no es una desconexión física del adaptador de red; es bloqueo lógico con proxy local + monitoreo NetLog/netstat. Un sondeo de 0.9 s puede omitir conexiones efímeras; por eso se combinan tres fuentes (NetLog, proxy, netstat). **No se declara ausencia absoluta de conexiones externas**: se reportan las observadas y las disparadas por acciones concretas.

### 6.2 Resultados por escenario/acción

| Escenario / acción | Duración / momento | Conexiones externas observadas | Clasificación |
|---|---|---|---|
| **Arranque en frío, perfil nuevo (bienvenida)** | 0–6 s | 0 conexiones TCP; NetLog muestra una `URL_REQUEST` a `https://redirector.gvt1.com/edgedl/chrome/dict/en-us-10-2.bdic` que termina en el mismo milisegundo sin DNS/socket/transacción HTTP; 0 `.bdic`; sin petición al proxy | **PASS con observación N-04** |
| **Bienvenida + IPC de perfil/avatar + “Continuar sin configurar” sin consentimiento** | ~6–9 s | 0 conexiones; 0 proxy | **PASS** |
| **Reposo en pantalla principal (22 s)** | ~10–32 s | 0 conexiones; 0 proxy | **PASS** |
| **Menú de usuario y Ajustes → Información personal** | ~34–37 s | 0 conexiones; 14 campos de perfil visibles | **PASS** |
| **Ajustes → Configuración general** | ~37–41 s | 0 conexiones | **PASS** |
| **Ajustes → Servicio de modelos (catálogo de proveedores)** | ~41–45 s | 0 conexiones; CHATSY HOME listado editable; CherryIN visible como opción | **PASS** |
| **Selector de modelos** | ~65.7 s | 0 conexiones; diálogo “No hay modelos disponibles” + “Configurar modelos personalizados” | **PASS** |
| **Ajustes → Agentes (Beta)** | ~13 s en pase follow-up | 0 conexiones nuevas en el gesto; UI muestra agentes CLI locales (Codex, Cursor, etc.) | **PASS** |
| **Ajustes → Acerca de CHATSY STUDIO + clic “Comprobar actualizaciones”** | ~55–59 s | 0 conexiones; 0 peticiones; actualizador deshabilitado | **PASS** |
| **Centro de notificaciones** | ~73 s | 0 conexiones; “No hay notificaciones” (pref oficial `false`) | **PASS** |
| **Extensiones → Descubrir (Habilidades)** | clic ~67 s; red desde 22:42:05 (aprox. 69 s) | **55 registros de conexión en `netstat`** a IPs externas (`172.67.197.38:443` Cloudflare, `185.199.109.133:443`, `140.82.114.3:443` GitHub); NetLog: `skills.cherryin.ai` 15 URLs (14 páginas `/api/skills?limit=100&offset=0..1300&sort=popular`), `a.nel.cloudflare.com` 14 reportes NEL, `github.com` 6, `avatars.githubusercontent.com` 6; 0 credenciales enviadas | **FAIL / N-01 (MEDIUM)** |
| **Relanzamiento con pestaña Extensiones restaurada** | 35 s | Al cargar la ventana, el proxy local recibió 6 `CONNECT` (1 a `skills.cherryin.ai:443`, 5 a `github.com:443`) bloqueados con 502; 0 conexiones directas en `netstat` | **FAIL / N-01 (confirmación de repetición automática)** |
| **Perfil migrado (inicio en Inicio, sin Extensions) con proxy bloqueante** | 49.6 s | 0 peticiones al proxy; 0 conexiones externas; NetLog solo muestra la `URL_REQUEST` cancelada de diccionario; 0 `.bdic` | **PASS** |
| **Consentimiento afirmativo (perfil nuevo)** | ~10 s | 0 peticiones; 0 conexiones | **PASS** |
| **Funcionamiento offline / sin CHATSY HOME** | Todos los pases | Núcleo (arranque, onboarding, perfil, ajustes, proveedores, modelos, notificaciones, actualizador) funciona sin red externa y con CHATSY HOME ausente; al abrir Extensiones con proxy bloqueante la sección permanece en “Cargando…” sin catálogo local | **PASS parcial (núcleo) / FAIL (catálogo de Habilidades offline)** |
| **Webviews restringidas** | No abiertas en vivo | Sin conexiones automáticas atribuibles; código aplica preferencia de spellcheck a sesiones restringidas y `persist:webview`; pruebas `WebviewService`/`MainWindowService` en verde; 0 `.bdic` | **NOT TESTED en vivo / PASS estático y pruebas** |
| **Corrector ortográfico** | Todo el pase | 0 archivos `.bdic`; 0 descargas; NetLog con una `URL_REQUEST` cancelada de diccionario en el arranque (N-04) | **PASS con observación N-04** |
| **Actualizador / Anuncios** | Ajustes/Notificaciones | 0 conexiones; preferencias `false`; `queryUpdateAvailability` sin red; `OfficialAnnouncementService` sin programar por preferencia `false` | **PASS** |

**Atribución CHATSY vs. sistema/otras apps:** las conexiones registradas en `netstat` pertenecen a PIDs descendientes del proceso `CHATSY STUDIO.exe` lanzado desde la copia temporal (p. ej., PID 39456 en el proceso de red; ruta de ejecutable en scratchpad verificada), no a procesos del sistema ni del navegador del propietario. Las conexiones de `github.com`/`avatars.githubusercontent.com`/`skills.cherryin.ai` y `a.nel.cloudflare.com` se originaron en el proceso de red de Electron (PID 39456) y coinciden temporalmente con el clic en Extensiones; `redirector.gvt1.com` no tuvo conexión TCP registrada.

**No se observaron conexiones a** `config.cherry-ai.com`, `accounts-portal`, `cloud.cherryai.com`, `api.cherry-ai.com` (anuncios/otras), `releases.cherry-ai.com`, `updates.chatsy.invalid`, `redirector.gvt1.com` (TCP), `raw.githubusercontent.com/CherryHQ` ni `raw.gitcode.com/CherryHQ`.

---

## 7. Verificación de artefactos

### 7.1 Hashes y correspondencia

| Artefacto | Tamaño | SHA-256 medido | Verificación |
|---|---:|---|---|
| `dist/CHATSY-STUDIO-0.1.2-win-x64-setup.exe` | 334,659,835 | `e75a910ca3db41e334ce6b9efbdc8452a6a5834ed69fde7c4122b23abe1136fa` | Coincide con `SHA256SUMS.txt`; SHA-512 real `203ULkYPFtQMfa4knDHFU8qmRO3rqeS0hP2lmNTA/NQvqznm4SY+cKntD+8NCxIsxmSH8oOb0woKT3RJNaZbWg==` coincide con `latest.yml` |
| `dist/CHATSY-STUDIO-0.1.2-win-x64-portable.exe` | 334,128,559 | `ddcbd9e3e6094fa57674babfa64df0c46b119068188245d081e27b5c1978d952` | Coincide con `SHA256SUMS.txt`; sin SHA-512 en `latest.yml` (solo aplica al setup) |
| `dist/CHATSY-STUDIO-0.1.2-win-x64-setup.exe.blockmap` | 349,695 | `467980506b4b88f59c9f737634bc759ec227ad972f90cc11512e8c9b579f7cb2` | Coincide con `SHA256SUMS.txt` |
| `dist/latest.yml` | 1,615 | `374b23091445d7fe7aee73c243722edb05f644da6a0c5fc7d8950be464e411a8` | Coincide con `SHA256SUMS.txt`; UTF-8 válido (0 caracteres de reemplazo); `version: 0.1.2`, `path`, `size` y `sha512` coherentes |
| `dist/win-unpacked/resources/app.asar` | 231,618,663 | `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9` | No listado en `SHA256SUMS.txt` (esperado) |
| `app.asar` embebido en setup (extraído con 7za a scratchpad) | 231,618,663 | `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9` | **Idéntico** al de `win-unpacked` |
| `app.asar` embebido en portable (extraído con 7za a scratchpad) | 231,618,663 | `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9` | **Idéntico** al de `win-unpacked` |

- `SHA256SUMS.txt` (401 bytes) contiene exactamente los cuatro hashes anteriores y todos coinciden.
- **Correspondencia código compilado ↔ artefacto:** `app.asar` tiene 20,099 entradas; 4,654 archivos de `out/` están empaquetados y sus SHA-256 coinciden 4,654/4,654 con `out/` actual. Los 11 archivos de `out/` no incluidos son los esperados: `pi-acp/index.mjs` y `pi-acp/LICENSE` (empaquetados en `resources/pi-acp/`) y 9 mapas `.map` de `utility-process`. `pnpm build` desde HEAD reprodujo los 4,665 archivos de `out/` con SHA-256 idénticos a los previos al build; por tanto el `app.asar` de `win-unpacked` y los `app.asar` embebidos en setup/portable corresponden al código compilado desde `3cf9134f2b`. No hay `.map`, `src/`, `docs/` ni `scripts/` en `app.asar`.
- **Listados de setup/portable (7za):** no contienen `app-update.yml`, `release-history.json`, `resources/cherry-studio/` ni `@cherryinternal/accounts-portal`; sí contienen `resources/app.asar`, `resources/pi-acp`, `resources/provider-registry`, `resources/app.asar.unpacked`. `win-unpacked/resources` tampoco contiene `app-update.yml` ni `cherry-studio`. `dist/` no contiene `data/` ni artefactos 0.1.1.

### 7.2 Metadatos y firma

| Archivo | Authenticode | ProductName / ProductVersion | CompanyName / LegalCopyright | FileDescription |
|---|---|---|---|---|
| `setup.exe` | `NotSigned` | `CHATSY STUDIO` / `0.1.2` | `CHATSY STUDIO` / `Copyright © 2026 CHATSY STUDIO` | `Estación de trabajo de inteligencia artificial local y en la nube para CHATSY STUDIO.` |
| `portable.exe` | `NotSigned` | `CHATSY STUDIO` / `0.1.2` | `CHATSY STUDIO` / `Copyright © 2026 CHATSY STUDIO` | `Estación de trabajo de inteligencia artificial local y en la nube para CHATSY STUDIO.` |
| `win-unpacked/CHATSY STUDIO.exe` | `NotSigned` | `CHATSY STUDIO` / `0.1.2.0` | `CHATSY STUDIO` / `Copyright © 2026 CHATSY STUDIO` | `CHATSY STUDIO` |

- `app.asar/package.json`: `name=chatsy-studio`, `version=0.1.2`, `author=CHATSY STUDIO`, `license=AGPL-3.0-or-later`, `homepage=https://github.com/doc-haz/chatsy-studio`, descripción propia en español; sin dependencias `@cherryinternal`/`accounts-portal`.
- **A-02 permanece abierto:** los tres binarios están sin firma (`NotSigned`).
- **Secretos:** `chatsy:artifacts:check` (14 marcadores prohibidos ausentes en asar, `app.asar.unpacked`, ejecutable y ambos instaladores) y escaneo independiente de 14 tokens en asar/out dieron 0 coincidencias. No se encontraron `.env` ni credenciales reales en el repositorio; sí el literal heredado `GvI6…` en script/test (N-05), no empaquetado.
- **Observaciones de higiene (LOW/INFORMATIONAL):**
  - `dist/builder-effective-config.yaml` tiene marca de tiempo antigua (10:50 a. m.) y conserva configuración de una compilación anterior (`x-scheme-handler/cherrystudio`, notas de v0.1.1); no se envía ni está en `SHA256SUMS.txt`.
  - `latest.yml` se sigue generando con `electron-builder` y no lo consume la app.
  - N-07: licencias de Electron/Chromium eliminadas por `after-pack.js` en Windows (preexistente).

---

## 8. Validación funcional

### 8.1 Estática y automatizada

| Prueba | Resultado | Detalle |
|---|---|---|
| `pnpm build` | **PASS** | exit 0; typecheck del workspace + builds main/preload/renderer/utility/pi-acp; `out/` reproducible bit a bit |
| `oxlint --deny-warnings` | **PASS** | exit 0 |
| `chatsy:i18n:check`, `branding:check`, `providers:check`, `build:builtin-knowledge:check`, `chatsy:artifacts:check` | **PASS** | sin regresiones |
| Main (26 archivos) | **PASS parcial** | 1,207 passed, 3 failed, 1 skipped; los 3 fallos son `guardRules.test.ts` que esperan texto en inglés cuando la app está en es-MX (`outside the sandbox` vs “fuera del entorno aislado”); el commit v0.1.2 solo actualizó el mock de `USER_DATA_SQLITE_GUARD_REASON`, no introdujo el fallo de localización, pero la suite main no está 100% verde. |
| Renderer (14 archivos) | **PASS** | 271/271, incluye onboarding, consentimiento, defaults, avisos inertes de Cherry Cloud, proveedores, modelos, menú de duplicado |
| Scripts (empaquetado) | **PASS** | 6/6 |
| Duplicado (`TopicService` + `topics` handler) | **PASS** | 107/107 |

### 8.2 Ejecución en vivo (`win-unpacked` en perfil aislado)

| Función | Resultado | Evidencia |
|---|---|---|
| Arranque | **PASS** | Proceso estable; `title=CHATSY STUDIO`, `lang=es-MX`, `app.get_info.version=0.1.2`; logs de bootstrap/migración sin errores fatales |
| Bienvenida | **PASS** | “Bienvenido a CHATSY STUDIO”, subtítulo es-MX, tres opciones, aviso local, sin CherryIN/Cherry Cloud como vía principal; captura guardada en scratchpad |
| Consentimiento | **PASS** | Ver 4.2; `data_collection.enabled=false` y `policy_version` vacío/persistido según acción |
| Perfil | **PASS** | 14 campos visibles y persistidos (se conservaron `Ana`, `López` en perfil migrado); `app.user.profile_context_enabled=false` |
| Avatares | **PASS** | `profile.set_avatar` emoji y preset `studio` persistidos (`app.user.avatar="chatsy:studio"`); URL remota rechazada para loopback/metadatos/localhost/IP privada/`file://`; sin peticiones externas |
| Migración | **PASS** | Perfil heredado simulado: seeder CherryAI v3, identidad CHATSY, anuncios oficiales off, consentimiento y datos personales/avatar preservados, proxy custom preservado; sin onboarding |
| Asistentes | **PASS** | Nombres/avatares CHATSY Assistant/Support y asistente CHATSY tras migración; página Ajustes → Agentes abre sin red (gestión de agentes CLI locales; edición/borrado no se ejercitó en vivo) |
| Duplicación de conversaciones | **PASS** | Llamada Data API en vivo `POST /topics/audit-dup-src/duplicate {nodeId:"audit-dup-selected"}` → `201`, topic nuevo `a4dc2a39…`, 3 mensajes copiados (root virtual + root prompt + answer) y original intacto; pruebas de servicio/handler/menú en verde |
| Modelos independientes | **PASS** | 8 claves de modelo en `null` en perfil nuevo; pruebas de hook/resolver/aiGeneration en verde; sin cascada en ajustes |
| Sin cuenta Cherry | **PASS** | No se pidió login; `cherry_cloud.login.start`/`subscription.start` deshabilitados; todo el flujo funciona sin cuenta |
| Sin conexión a CHATSY HOME | **PASS** | `chatsy-home` habilitado con `http://localhost:3000/v1` ausente; la app abre, navega y guarda ajustes sin errores fatales |
| Funcionamiento offline | **PASS parcial** | Con proxy custom 502: arranque, Inicio, ajustes, perfil, modelos y duplicado funcionan; Extensiones/Descubrir queda en “Cargando…” y depende de red (N-01) |
| Ejecución portable | **BLOCKED** | Norton bloqueó la copia temporal del portable (`IDP.HELU.PSD11`); no se desactivó Norton ni se reintentó; no se ejecutó instalador |
| Configuración de proveedores | **PASS** | Catálogo de 70 proveedores visible; CHATSY HOME editable con endpoint local; CherryIN deshabilitado por defecto; sin peticiones de red al abrir |
| Webviews restringidas / spellcheck | **PASS estático/tests / NOT TESTED webview en vivo** | Preferencia aplicada a `defaultSession`, sesiones restringidas y `persist:webview`; 0 `.bdic`; NetLog solo muestra la petición de diccionario cancelada (N-04) |
| Instalación/desinstalación/actualización en VM limpia | **NOT TESTED / BLOCKED** | Fuera de alcance seguro sin VM limpia y autorización; artefactos solo verificados estáticamente |
| Proveedores con credenciales reales | **NOT TESTED** | Sin credenciales reales por restricción |
| Linux x64 | **NOT TESTED / BLOCKED** | C-01 |

---

## 9. Nuevos hallazgos y observaciones

### 9.1 Nuevos

#### N-01 — Catálogo de Habilidades (Extensiones → Descubrir) contacta servicios externos sin aviso/opt-in y se repite al restaurar la pestaña (MEDIUM)

- **Evidencia:** `src/shared/utils/cherrySkillMarketplace.ts` define `CHERRY_SKILL_MARKETPLACE_URL='https://skills.cherryin.ai'`; `src/main/features/plugins/skills/cherrySkillMarketplace.ts` hace `net.fetch` a `/api/skills?limit=100&offset=N&sort=popular`; `useMarketplace.ts` pagina automáticamente al abrir Descubrir. En vivo (perfil nuevo): al hacer clic en Extensiones (t≈68 s), `netstat` registró 55 muestras de conexiones a `172.67.197.38:443`, `185.199.109.133:443` y `140.82.114.3:443`; NetLog mostró 14 páginas de `skills.cherryin.ai/api/skills`, 14 reportes `a.nel.cloudflare.com/report/v4`, 5 `github.com/*.png?size=96` y avatares de `avatars.githubusercontent.com`. Al relanzar el perfil con la pestaña Extensiones restaurada y proxy bloqueante, el proxy recibió 6 `CONNECT` (1 a `skills.cherryin.ai:443`, 5 a `github.com:443`) inmediatamente al cargar la ventana; con proxy bloqueante la sección quedó en “Cargando…”.
- **Impacto:** contradice la afirmación del aviso de bienvenida “Solo se envían datos a los proveedores de IA que configures” (se envía IP/User-Agent a CherryIN, GitHub y Cloudflare sin configurar proveedor), la expectativa de independencia/offline y la afirmación amplia de “0 conexiones remotas” si se interpreta fuera del arranque en reposo. No envía credenciales ni datos de perfil y es una función heredada de upstream, pero el propietario debe decidirlo antes de uso cotidiano/distribución.
- **Clasificación:** **MEDIUM / FAIL (red de catálogos)**.
- **Recomendación:** mostrar aviso/opt-in explícito la primera vez que se abre Descubrir, incluir la finalidad y terceros en el aviso de privacidad, evitar la carga automática de todas las páginas y avatares (paginación bajo demanda), ofrecer un modo offline/caché local y corregir la redacción del aviso de bienvenida. Si se busca independencia total de CherryIN, considerar retirar o reemplazar el marketplace por un catálogo propio.

#### N-02 — Norton bloquea el portable v0.1.2 (`IDP.HELU.PSD11`); ejecución portable no validada y detección no documentada (MEDIUM)

- **Evidencia:** al ejecutar la copia temporal `CHATSY-STUDIO-0.1.2-win-x64-portable.exe` (hash idéntico al oficial `ddcbd9e3…`), Norton Protección conductual mostró “Amenaza bloqueada — `IDP.HELU.PSD11` — Hemos bloqueado CHATSY-STUDIO-0.1.2-win-x64-po… porque estaba infectado” (19/12/2026 16:29–16:30; captura del propietario). No se desactivó Norton ni se crearon exclusiones; no se reintentó. `docs/chatsy/NORTON_DETECTIONS.md` solo documenta `IDP.HELU.PSE97` sobre `rg.exe` (18/12/2026).
- **Impacto:** bloquea la validación en vivo del portable y añade fricción de distribución/uso en equipos con Norton; probable falso positivo conductual por SFX/7z sin firma que extrae y ejecuta un binario en `%TEMP%` (patrón también señalado en NORTON_DETECTIONS para otro ejecutable no firmado). El `win-unpacked` y los hashes/integridad del portable son correctos; el bloqueo es del control de seguridad del entorno, no se atribuye a malware confirmado.
- **Clasificación:** **MEDIUM / BLOCKED (portable)**.
- **Recomendación:** documentar la detección en `NORTON_DETECTIONS.md` cuando el propietario lo autorice; evaluar firma Authenticode/canal de distribución que reduzca detecciones; validar el portable en un entorno/VM limpio con autorización expresa sin desactivar Norton; mientras tanto usar `win-unpacked` o instalador solo con verificación de hash y decisión del propietario.

#### N-03 — `ProtocolService` sigue registrando `cherrystudio` en el archivo `.desktop` de AppImage Linux (LOW)

- **Evidencia:** `src/main/services/protocol/ProtocolService.ts:298` escribe `MimeType=x-scheme-handler/chatsy;x-scheme-handler/cherrystudio;` en el `.desktop` de AppImage (`setupAppImageDeepLink`); el comentario de `:276` aún menciona callbacks `cherrystudio://`. En cambio, `CHANGELOG.md:17`, `SECURITY.md:24`, `IDENTITY.md:15,29` afirman que `cherrystudio://` “ya no se registra en el sistema operativo, instalador ni Linux” y que solo se registra `chatsy://`. En Windows/registro general `REGISTERED_PROTOCOL_SCHEMES=['chatsy']` sí se cumple; `electron-builder.yml` solo declara `x-scheme-handler/chatsy`.
- **Impacto:** en Linux/AppImage (no validado aún) el sistema registraría también el esquema heredado, contradiciendo las afirmaciones de independencia y la documentación. No afecta a Windows ni es vulnerabilidad por sí solo; el broadcast de hosts desconocidos de `cherrystudio://` sigue siendo el riesgo A-06 documentado.
- **Clasificación:** **LOW / FAIL documental-funcional (Linux)**.
- **Recomendación:** quitar `x-scheme-handler/${CHERRY_STUDIO_PROTOCOL}` del `.desktop` generado (dejar solo `chatsy`), actualizar comentario/prueba y validar en Linux real.

#### N-04 — NetLog registra una `URL_REQUEST` de diccionario de Chromium cancelada al inicio (LOW / INFORMATIONAL)

- **Evidencia:** en los cuatro pases en vivo, NetLog contiene `https://redirector.gvt1.com/edgedl/chrome/dict/en-us-10-2.bdic` creada al cargar la ventana principal (evento `URL_REQUEST` + `GET /edgedl/chrome/dict/en-us-10-2.bdic`), que termina en el mismo milisegundo (eventos de fin/cierre de fuente 52) sin resolución DNS, sin socket, sin transacción HTTP; `netstat` no registró conexión a `redirector.gvt1.com`, el proxy no recibió petición, `Dictionaries/` quedó vacío y `bdicFiles=0`. Probablemente Chromium crea la petición antes de que `setupSpellCheck()` desactive el corrector y la cancela al aplicar la preferencia.
- **Impacto:** no hay descarga ni tráfico observado; pero la afirmación estricta “0 solicitudes” no es exacta si se inspecciona NetLog, y una carrera de arranque futura podría convertirla en descarga real si el orden de inicialización cambia.
- **Clasificación:** **LOW / PASS con observación (spellcheck)**.
- **Recomendación:** aplicar `setSpellCheckerEnabled(false)`/`setSpellCheckerLanguages([])` antes de crear cualquier `BrowserWindow` o sesión (o fijar `spellcheck:false` en `webPreferences` de la ventana principal y sesiones), y añadir una prueba NetLog de arranque que falle si aparece la URL.

#### N-05 — Restos de identidad/secretos heredados en reposo: sufijo CherryAI literal en script/test, variables de secretos CherryHQ en workflows y tipos/URLs muertas (LOW)

- **Evidencia:** `scripts/chatsy/check-chatsy-artifacts.mjs:21` y `src/main/services/cherryCloud/__tests__/cherryCloudIsolation.test.ts:99` contienen el literal `GvI6I5ZrEHcGOWjO5AKhJKGmnwwGfM62XKpWqkjhvzRU2NZIinM77aTGIqhqys0g` (antiguo `CLIENT_SECRET_SUFFIX` de CherryAI, eliminado de `cherryai.ts`); `.github/workflows/release.yml:244-245,301-302`, `preview-release.yml:137-138`, `nightly-build.yml:107-108,129-130,147-148` pasan `secrets.MAIN_VITE_CHERRYAI_CLIENT_SECRET` y `secrets.MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET`; `scripts/release/js-bundle-cache.js:105-107` las lista; `src/main/env.d.ts` conserva `MAIN_VITE_CHERRY_CLOUD_API_ORIGIN`/`CONFIG_ORIGIN`/`REGION_ORIGINS`; `cherryCloud/README.md` sigue describiendo el login activo y pidiendo configurar el secreto; `out/main/main.js` conserva orígenes de `cherry-studio-relay.cherryai.com(.cn)` en código de `RemoteAccessService`/UI de conexiones aunque el servicio de relay oficial no está registrado. **No hay secretos reales en `dist/` ni en `app.asar`**; el sufijo era público en el código fuente upstream.
- **Impacto:** riesgo de reutilización accidental/futura de secretos de CherryHQ en CI o de reaparición de identidad; deuda de limpieza; no explotable en el artefacto actual.
- **Clasificación:** **LOW / INFORMATIONAL**.
- **Recomendación:** retirar las variables de secretos CherryHQ de workflows y de la lista de caché; eliminar `env.d.ts` de orígenes Cloud y código muerto `cherryCloud/*`/`OfficialRelayAccessService`/`officialRelay` si no se va a usar; usar un hash o marcador fragmentado en el script de artefactos en lugar del sufijo literal; actualizar `cherryCloud/README.md` para indicar que está deshabilitado.

#### N-06 — Enlaces visibles de Ayuda/Acerca de siguen apuntando a CherryHQ/CherryAI; documentación raíz y licencia con inconsistencias (LOW)

- **Evidencia:** `AboutSettings.tsx` enlaza `https://github.com/CherryHQ/cherry-studio` (repositorio, releases), `https://cherryai.com/docs`, `https://cherryai.com`, `https://enterprise.cherryai.com/` y comparativa de ediciones; en la UI en vivo de Acerca de aparecen “Ayuda”, “Documentación de Ayuda”, “Sitio web oficial”, “Proyecto de código abierto”, “Empresa”, “Comunidad vs Empresa”; `HelpMenu.tsx` abre la guía en `cherryai.com/docs`; `AppMenuService.ts` usa `cherryai.com(.cn)` y enlaces de issues/releases de `CherryHQ/cherry-studio`; `MainWindowService.ts:529-530` abre `cherryai.com/download` en el aviso de arquitectura macOS. `README.md` de la raíz sigue siendo el README upstream (“# 🍒 Cherry Studio”) y `PRIVACY.md` es la política de Cherry Studio del 20/08/2026; `package.json`/`app.asar` declaran `AGPL-3.0-or-later` mientras `LICENSE` y `README.md:190` dicen AGPL-3.0; las claves i18n de login/suscripción Cherry Cloud siguen en es-MX/en-US (sin uso visible) y en los otros 17 locales con textos de producto upstream.
- **Impacto:** identidad de producto mixta en superficies visibles y documentación; confusión del usuario sobre soporte/oficialidad; inconsistencia de licencia para terceros. No afecta la seguridad ni el aislamiento funcional.
- **Clasificación:** **LOW / PASS con observación (M-04 ampliado)**.
- **Recomendación:** redirigir enlaces de soporte/documentación/repositorio a canales CHATSY o marcarlos como referencia upstream; actualizar README/PRIVACY raíz (o eliminar PRIVACY heredado); unificar la expresión de licencia (`AGPL-3.0-only` vs `or-later`) con `LICENSE`/README; limpiar claves i18n muertas cuando no rompa paridad upstream.

#### N-07 — Licencias de Electron/Chromium eliminadas en el empaquetado Windows y exclusión amplia de licencias de `node_modules` (LOW / PREEXISTING ISSUE, revisión legal)

- **Evidencia:** `scripts/packaging/after-pack.js:69-71` (preexistente, no cambiado en v0.1.2) elimina `LICENSE.electron.txt` y `LICENSES.chromium.html` de `win-unpacked`; `electron-builder.yml:77` excluye `LICENSE`, `license`, `LICENSE.*`, `*.LICENSE.txt`, `NOTICE.txt`, `README.md` de `node_modules` en `app.asar`. `app.asar` conserva 66 entradas de licencias/avisos (p. ej. sqlite-vec, pi, Sentry, git), y `dist/win-unpacked/resources` conserva muchas licencias de binarios empaquetados (git, etc.), pero no los avisos de Electron/Chromium. `LICENSE` AGPL-3.0 está en la raíz del repo (no dentro de `win-unpacked`).
- **Impacto:** posible incumplimiento de obligaciones de aviso de licencias MIT/BSD de Electron/Chromium y de algunos paquetes npm en distribución pública; no bloquea pruebas internas.
- **Clasificación:** **LOW / PREEXISTING ISSUE (licencias)**.
- **Recomendación:** antes de distribución pública, incluir avisos de Electron/Chromium y terceros exigidos por sus licencias (o justificar su exclusión con revisión legal) y verificar que el instalador incluya el texto de licencia del proyecto.

### 9.2 Observaciones informativas

- **`docs/chatsy/REMEDIATION_V012_NOVA.md` ausente:** no hay informe de remediación dedicado de NOVA; la matriz de hallazgos está solo en `CHATSY_STUDIO_BUILD_PROGRESS.md`/`CHANGELOG.md`/`SECURITY.md`.
- **Documentación sobre el alcance de red:** `SECURITY.md:43` dice “0 conexiones remotas” sin acotar que la medición de 42 s no incluía abrir Extensiones/Descubrir; `CHANGELOG.md:12` sí dice “al arrancar”. Ajustar la redacción para no prometer ausencia absoluta.
- **Código muerto de Cherry Cloud/relay:** `CherryCloudService.ts`, `CherryCloudNotificationService.ts`, `OfficialRelayAccessService.ts`, `cloudOrigin.ts`, `machineCode.ts`, hooks/componentes de suscripción/cuota y claves i18n permanecen en el repositorio (en su mayoría fuera del bundle). No hay ruta activa, pero mantienen superficie y riesgo de reactivación accidental; además `officialRelay` deja hosts Cherry en el bundle.
- **`TopicNamingService` y modelo por defecto:** mantiene el respaldo quick→default documentado en prueba; decidir si se alinea con independencia estricta.
- **Prueba `guardRules.test.ts`:** 3 aserciones esperan texto en inglés con app en es-MX; es una prueba frágil preexistente que impide declarar la suite main 100% verde.
- **`builder-effective-config.yaml` obsoleto en `dist/`:** contiene `x-scheme-handler/cherrystudio` y notas de versión anteriores; no se empaqueta ni se suma en `SHA256SUMS.txt`; limpiar `dist/` antes de entrega.

---

## 10. Riesgos residuales

| Riesgo | Origen | Estado v0.1.2 | Mitigación / condición |
|---|---|---|---|
| Marketplace de Habilidades contacta `skills.cherryin.ai`/GitHub sin aviso y repite al restaurar pestaña | Nuevo/heredado funcional | **Abierto (N-01 MEDIUM)** | Opt-in + aviso de privacidad + paginación/caché/offline o retirar marketplace |
| Norton bloquea portable (`IDP.HELU.PSD11`); portable sin validar en vivo | Nuevo entorno/seguridad | **Abierto/BLOCKED (N-02 MEDIUM)** | Documentar, firmar/reducir heurística SFX, validar en VM limpia sin desactivar Norton; usar unpacked/instalador con verificación |
| Artefactos Windows sin firma Authenticode | Heredado | **Abierto (A-02 HIGH)** | Firmar setup/portable/ejecutable con certificado propio y timestamp; mantener uso interno |
| Linux x64 sin artefactos ni validación real; AppImage registraría `cherrystudio://` | Heredado + N-03 | **Abierto (C-01 CRITICAL / N-03 LOW)** | Corregir `.desktop` (solo `chatsy`), ejecutar plan Ubuntu/ROG Ally X, generar y verificar AppImage/deb/rpm |
| Riesgos heredados A-06 (SQLite en claro, secretos renderer, safeStorage Linux, CORS gateway, deep links, backups) | Heredado | **Abierto (A-06 HIGH para pública)** | Aceptación formal del propietario para uso interno; mitigar antes de release pública |
| Consultas externas de funciones opcionales (anuncios oficiales, relay, CherryIN) | Heredado | **Controlado por defecto; condicional** | Preferencias `false`/proveedor deshabilitado; si el usuario los activa, avisar en privacidad; mantener seeder de anuncios y gating |
| Petición de diccionario cancelada en NetLog | Nuevo residual | **Abierto (N-04 LOW)** | Aplicar spellcheck-off antes de crear ventana/sesiones y prueba NetLog de arranque |
| Restos de secretos/identidad (sufijo en script/test, secretos CherryHQ en workflows, hosts relay en bundle, enlaces CherryHQ) | Heredado/nuevo | **Abierto (N-05, N-06 LOW)** | Limpieza de CI/código muerto/enlaces/documentación |
| Licencias Electron/Chromium excluidas del paquete Windows | Heredado | **Abierto (N-07 LOW)** | Revisión legal e inclusión de avisos antes de distribución pública |
| B-01/B-02 observaciones menores | Heredado | **Abierto (LOW)** | Corregir validación de idioma y escape/etiquetas de `<user_profile>` |
| GuardRules suite con 3 fallos por localización | Heredado | **Abierto (LOW prueba)** | Ajustar prueba para fijar `app.language='en-US'` o expectativa localizada |

---

## 11. Evaluación preliminar de portabilidad (solo lectura; MISIÓN 008 posterior)

### 11.1 Rutas de almacenamiento y dependencias de AppData

| Ubicación | Contenido | Implicación para portabilidad |
|---|---|---|
| `%APPDATA%\ChatsyStudio` (no portable) / `<dir portable>\data` (portable) | `Data/cherrystudio.sqlite` (+WAL/SHM), `Notes`, `Agents`, `Skills`, `MiniApps`, `FileIntakes`, `logs`, `Runtime`, `Toolchain`, `Cache`, `Partitions`, `Crashpad`, `Dictionaries`, `Shared Dictionary`, `restore-staging` | En modo portable `userData` queda junto al ejecutable (`userDataLocation.ts:73-79`), pero ver `CHERRY_HOME` abajo. En `win-unpacked` no portable usa `%APPDATA%\ChatsyStudio`. |
| `%USERPROFILE%\.chatsy-studio` (`CHERRY_HOME`, `constants.ts:21,38-41`) | Observado en perfil aislado: `bin/` con `bun.exe`, `mise.exe`, `rg.exe`, `uv.exe`, `uvx.exe` (≈290 MB copiados desde recursos empaquetados); `BootConfigService` guarda `boot-config.json`; `pathRegistry.ts` define allí `bin`, `config` (MCP OAuth/config, memoria, mcp-registry, copilot token), `mcp`, `ovms`, `worktrees`, `repos`, `cache/uv`, `trace`, `install` | **Principal brecha de autocontención:** el portable y `win-unpacked` escriben fuera de su carpeta y fuera de `data/`. Un ZIP autocontenido debe redirigir `CHERRY_HOME` a una subcarpeta portable o al `data/` del paquete; hoy un equipo nuevo copia/descarga binarios y puede escribir cientos de MB en el perfil del usuario. |
| `%TEMP%\CherryStudio` (`app.temp`) y `%TEMP%` del SO | Archivos temporales de la app; el portable NSIS/7z se extrae en un directorio temporal único (`unpackDirName: true`) y ejecuta desde allí; crash dumps | Requiere espacio libre en `%TEMP%`; el portable no es un ZIP autocontenido real y el binario se ejecuta desde ruta temporal (coincide con la detección conductual de Norton N-02). |
| `%LOCALAPPDATA%` / caché de Chromium | En perfiles aislados se observó `PT-local/Microsoft`, cachés de GPU/reder; en uso normal parte queda bajo `userData` (`Partitions`, `Cache`, `Network`, etc.) | Portable con `userData` propio mantiene la mayoría, pero `safeStorage` y componentes de Chromium pueden usar estado del usuario/OS. |
| `resources/` del paquete | `app.asar`, `app.asar.unpacked` (binarios nativos, binarios `win32-x64`, skills integradas, Git portable, `pi-acp`, `provider-registry`, migraciones, `computer-use`) | Contenido autocontenido por arquitectura/plataforma; los binarios nativos y `git` portable son Windows x64; un ZIP para otra plataforma requiere build correspondiente. |

### 11.2 Credenciales y secretos ligados al equipo anfitrión

- **`safeStorage` (Windows DPAPI):** `feature.remote_access.identity_file` (`Runtime/remote-identity.enc`), credenciales de agentes locales (`localAgentCredentials.ts`: `encryptedEnv` en SQLite), token de Copilot (`CopilotService.ts`) y tokens OAuth de MCP (`ai/mcp/oauth/storage.ts`) se cifran con el almacén del sistema; al mover el perfil/portable a otro usuario o equipo Windows pueden no descifrarse (se requiere reautenticación/reset). `deviceIdentity.ts` tiene fallback `0600` en Linux sin keyring (`basic_text`), documentado en A-06.
- **Credenciales en claro en SQLite:** `user_provider.api_keys`/`auth_config` (API keys, tokens OAuth de proveedores, incluido CherryIN si se configura), configuración de proveedores y datos de sesión de agentes quedan en `Data/cherrystudio.sqlite`; copiar el ZIP/portable propaga secretos utilizables a otra máquina (riesgo de seguridad además de portabilidad). Los backups locales/ZIP no están cifrados por defecto (A-06).
- **`machine_code`/Cherry Cloud:** ya no aplica a Cherry Cloud (servicio deshabilitado); `RemoteAccessService` usa identidad de dispositivo propia cifrada; `NodeProxyController`/Certificados del sistema pueden depender del host.

### 11.3 Rutas absolutas y bases de datos

- **SQLite/WAL:** `Data/cherrystudio.sqlite` con `-wal`/`-shm`; copiar/mover/backup con la app abierta puede corromper o perder las últimas transacciones; el cierre debe hacer checkpoint (o usar `VACUUM INTO`/backup API) antes de empaquetar un ZIP. Hay 84 tablas y migraciones automáticas al abrir versiones nuevas; abrir un perfil de versión superior con una versión anterior no está soportado (downgrade no seguro).
- **Rutas absolutas guardadas:** `agent_workspace`/workspaces de agentes, `file_entry.external_path`, adjuntos e `FileIntakes`, rutas de proyectos/repos, `app.user_data_path` en `boot-config.json` (clave = ruta normalizada del ejecutable; para portable `getNormalizedExecutablePath()` usa `<PORTABLE_EXECUTABLE_DIR>/cherry-studio-portable.exe`, independiente del nombre real del exe, pero cambia si se mueve la carpeta y se ignora si no coincide), `data.backup.*.path` con prefijo `/cherry-studio`, rutas de MCP/config en `~/.chatsy-studio`. Mover el paquete a otra letra/carpeta/equipo deja referencias rotas que deben migrarse o limpiarse.
- **Temporales/restauración:** `restore-staging`, archivos `FileIntakes`, bloqueos de instancia única y archivos `.lock` en `userData`; copiar mientras la app está abierta puede dejar estado inconsistente.

### 11.4 Dependencias del instalador y posibilidad de ZIP autocontenido

- **Instalador NSIS:** escribe en `Program Files`/`AppData`, registro de Windows, accesos directos, desinstalador y protocolo `chatsy://`; no se ejecutó en esta auditoría. El portable es un SFX 7z que se extrae a `%TEMP%` y ejecuta `CHATSY STUDIO.exe`; requiere permiso de escritura junto al exe para `data/` y espacio temporal; sin firma Authenticode.
- **`win-unpacked` como base de ZIP:** ya contiene todo lo necesario (Electron, `resources/app.asar`, binarios nativos, `git`, `pi-acp`, migraciones, `computer-use`, `provider-registry`) y es el que se validó en vivo. Un ZIP de esa carpeta + un lanzador que fije un modo portable sería la vía más viable, **pero hoy no es autocontenido** por `CHERRY_HOME` (`~/.chatsy-studio`), `%TEMP%`, `app.user_data_path`, credenciales `safeStorage` y rutas absolutas en DB.
- **Trabajo recomendado para MISIÓN 008 (no implementar ahora):**
  1. Introducir un modo “portable/ZIP” explícito (sin depender solo de `PORTABLE_EXECUTABLE_DIR`) que redirija `userData`, `CHERRY_HOME` (`bin/config/cache/repos/worktrees`), `app.temp` y `app.user_data_path` a `<carpeta>/data` o `<carpeta>/.chatsy-studio`; validar permisos de escritura y mostrar error claro si la carpeta es de solo lectura.
  2. Evitar copiar ~290 MB de binarios a `~/.chatsy-studio/bin` en modo ZIP (usar recursos empaquetados directamente o hardlinks/copia dentro de la carpeta portable), y probar arranque sin conexión.
  3. Definir política de credenciales al mover el paquete: no copiar `safeStorage`/SQLite con secretos por defecto o advertir; permitir perfil limpio, reautenticación y borrado seguro; documentar que SQLite contiene API keys.
  4. Normalizar/relocalizar o limpiar rutas absolutas al mover; hacer checkpoint/backup consistente de SQLite antes de cerrar/empaquetar; probar mover el ZIP de carpeta y de equipo (Windows 11 limpio), rutas con espacios/acentos, disco extraíble y carpeta de solo lectura.
  5. Empaquetar ZIP con suma SHA-256/SHA-512, sin `app-update.yml`/`release-history.json`, con avisos de licencia (N-07) y, si se mantiene SFX/portable, revisar firma/heurística Norton (N-02). Evaluar si el ZIP usa `win-unpacked` (sin extracción a `%TEMP%`) para evitar el patrón que detectó Norton.
  6. No declarar ZIP/portable validado hasta repetir arranque, onboarding, perfil, migración, proveedores y offline en una VM limpia y en otra ruta/equipo.

---

## 12. Recomendaciones priorizadas para la MISIÓN 008

### P0 — Antes de ampliar uso interno o preparar release
1. **N-01:** aviso/opt-in explícito para Extensiones → Descubrir; actualizar el aviso de privacidad (“solo proveedores configurados” hoy es inexacto); evitar la carga automática de 14 páginas/avatares y la repetición al restaurar pestaña; probar modo offline.
2. **N-02:** documentar `IDP.HELU.PSD11` en `NORTON_DETECTIONS.md` y validar el portable en VM limpia/entorno autorizado sin desactivar Norton; no distribuir el portable sin resolver firma/heurística.
3. **N-03/N-06:** quitar `cherrystudio` del `.desktop` de AppImage; corregir enlaces de Ayuda/Acerca de/repositorio y documentación raíz (README/PRIVACY) antes de declarar independencia total; alinear licencia declarada.
4. **N-05:** retirar secretos CherryHQ de workflows/caché, limpiar `env.d.ts`/código muerto de Cherry Cloud/relay y sustituir el literal del sufijo por hash/fragmento en el script de artefactos.
5. **N-04:** aplicar spellcheck-off antes de crear ventana/sesiones y añadir prueba NetLog de arranque; actualizar la afirmación de “0 solicitudes” a “0 conexiones/descargas observadas”.
6. **C-01/A-02/A-06/B-01/B-02:** mantener las condiciones heredadas; no declarar Linux estable ni release pública sin firma, VM limpia, validación Linux real y aceptación/mitigación de riesgos A-06.

### P1 — Portabilidad y calidad
7. Diseñar y probar el modo ZIP/portable autocontenido (sección 11.4) en MISIÓN 008, sin tocar CHATSY HOME/Móvil/MAGI.
8. Corregir `guardRules.test.ts` (fijar idioma de prueba o expectativa localizada) y añadir pruebas E2E de bienvenida/consentimiento/migración/duplicado y de red con proxy propio.
9. Revisar N-07 con criterio legal antes de distribución pública; incluir licencias faltantes.
10. Limpiar `builder-effective-config.yaml`/`latest.yml` de `dist/` si no se publican y mantener `SHA256SUMS.txt` como fuente de verificación.

---

## 13. Estado final del repositorio

- **Rama:** `chatsy-development`; **HEAD:** `3cf9134f2b8aa681e63d3acac7eeaa71185cf068`.
- **Cambios en el repositorio:** únicamente el archivo nuevo `docs/chatsy/AUDIT_V012_EXTRA.md` (sin cambios en código, configuración, `package.json`, `pnpm-lock.yaml` ni artefactos versionados).
- **Artefactos oficiales:** `dist/` no fue modificado; los hashes SHA-256 de setup (`e75a910c…`), portable (`ddcbd9e3…`), blockmap (`46798050…`) y `latest.yml` (`374b2309…`) coinciden con `dist/SHA256SUMS.txt` al cierre. El hash del portable no cambió pese al bloqueo de Norton sobre la copia temporal.
- **`out/`:** regenerado por el build de verificación; los 4,665 archivos tienen SHA-256 idéntico al estado previo (build reproducible bit a bit); no es un artefacto versionado.
- **Temporales:** todos los perfiles, capturas, logs de pruebas, NetLogs, proxy y copias de extracción quedaron en `C:\Users\doc_haz\AppData\Local\Temp\opencode\audit-v012\` (fuera del repositorio). No se tocó el perfil real del propietario, CHATSY HOME, Mobile, MAGI ni Norton.

---

## 14. Conclusión

CHATSY STUDIO v0.1.2 cierra con evidencia independiente las correcciones críticas de la MISIÓN 006: A-01 quedó endurecido y probado; M-01 exige consentimiento afirmativo real; M-02 elimina el fallback CherryAI y migra perfiles; M-03 separa los defaults por categoría; M-04 limpia los prompts/textos señalados; Cherry Cloud/CherryAI, `@cherryinternal/accounts-portal`, el actualizador y el catálogo remoto heredados quedan excluidos o inertes; los artefactos son íntegros, propios en metadatos y corresponden exactamente al código de `3cf9134f2b`. El build es reproducible y la ejecución en vivo en `win-unpacked` funciona sin cuenta Cherry, sin CHATSY HOME y con el núcleo operativo offline.

Quedan condiciones y hallazgos que impiden una aprobación limpia o pública: el catálogo de Habilidades de Extensiones realiza consultas externas no advertidas a `skills.cherryin.ai`/GitHub y las repite si la pestaña queda activa (N-01, MEDIUM); Norton bloqueó la ejecución del portable con `IDP.HELU.PSD11` y la detección no está documentada (N-02, MEDIUM); permanecen A-02 sin firma, A-06, C-01/B-01/B-02, residuos de identidad/enlaces/licencias/secretos en CI (N-03 a N-07) y falta validación en VM limpia/Linux/proveedores reales.

**Veredicto final: `APPROVED WITH CONDITIONS`** — aprobado únicamente como **candidato interno Windows x64 v0.1.2** para validación controlada y uso interno del propietario, con las condiciones de las secciones 10–12. **No aprobado para distribución pública, no aprobado como portable validado en este entorno y no aprobado para soporte Linux estable.**
