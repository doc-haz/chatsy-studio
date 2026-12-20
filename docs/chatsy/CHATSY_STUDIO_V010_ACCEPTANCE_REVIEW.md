# CHATSY STUDIO v0.1.0 — REVISIÓN INDEPENDIENTE DE ACEPTACIÓN

> Revisión independiente de la implementación y del empaquetado Windows x64 de CHATSY STUDIO v0.1.0.
> Documento de aceptación técnica. **No modifica código, artefactos, configuraciones ni repositorios.**

| Campo | Valor |
|---|---|
| Fecha | 2026-12-18 |
| Repositorio | `<repo-checkout>` (rama `chatsy-development`) |
| Commit revisado | `3dc433dbe7495e2e0c6b4af88a72d2f1bdbf0d00` (`3dc433dbe7`) |
| Código funcional de los artefactos | `3567ed8fe8`; la diferencia `3567ed8fe8..3dc433dbe7` son sólo 2 documentos (`git diff --name-only` verificado) |
| Base upstream local | `upstream/main` = `5b573a235d`; HEAD está adelante por los commits CHATSY y un merge de sync |
| Alcance | Revisión de cambios vs upstream, artefactos Windows x64, identidad, i18n es-MX, marca/icono, actualizaciones, seguridad, secretos, metadatos, preparación Linux y arquitectura para futuro CHATSY HOME WEB |
| Restricciones respetadas | Sin cambios de código, sin builds, sin instalación/desinstalación, sin push, sin releases, sin tocar Norton, CHATSY HOME, MAGI ni Mobile |
| Único artefacto creado | `docs/chatsy/CHATSY_STUDIO_V010_ACCEPTANCE_REVIEW.md` |

---

## 1. Dictamen final

## **APROBADO CON OBSERVACIONES**

**Alcance del dictamen:**

- **Windows x64 (candidato v0.1.0):** el build y los artefactos existen, son íntegros, corresponden al código revisado y conservan la funcionalidad de upstream. Es **apto como candidato para validación interna controlada**, con las observaciones de este informe.
- **Distribución pública /release estable en Windows:** **NO APTO todavía.** Faltan firma Authenticode, limpieza de metadatos heredados, cierre completo de rutas de actualización/enlaces de Cherry, cierre total de la oferta comercial residual y pruebas de instalación/desinstalación/actualización en VM limpia.
- **Linux x64:** **NO APROBADO / PENDIENTE.** NOVA no ejecutó build, empaquetado ni pruebas en Ubuntu x64; la propia enmienda de plataformas exige paridad Windows/Linux desde v0.1.0 (`docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md`: "Estado: PENDIENTE DE EJECUCIÓN REAL"). Sin evidencia real de AppImage/deb/rpm y de ejecución X11/Wayland no puede declararse v0.1.0 estable en Linux.

**Resumen de hallazgos:** 1 crítico de aceptación (Linux sin validar), 5 altos, 7 medios y 5 bajos/informativos. No se hallaron defectos críticos de integridad en los artefactos Windows ni secretos reales en el repositorio. El detalle y la clasificación están en §5.

---

## 2. Metodología, evidencia ejecutada y límites

### 2.1 Verificado directamente en esta revisión (solo lectura)

- Estado Git, rama, commit, merge-base/diff vs `upstream/main` y enumeración de archivos añadidos/modificados/eliminados.
- `git diff --name-status`, `--numstat`, `--diff-filter=D` y revisión dirigida de los cambios de código no-i18n.
- Hashes **SHA-256** de `setup.exe`, `portable.exe`, `blockmap` y `latest.yml` contra `dist/SHA256SUMS.txt`.
- Hash **SHA-512** y tamaño del `setup.exe` contra `dist/latest.yml`.
- Firma **Authenticode** (`Get-AuthenticodeSignature`) y propiedades de versión (`VersionInfo`) de `setup.exe`, `portable.exe` y `dist/win-unpacked/CHATSY STUDIO.exe`.
- Extracción del icono asociado de los tres ejecutables y comparación píxel a píxel (32×32) contra `build/icons/32x32.png`.
- Verificación de `resources/chatsy-branding/generated/manifest.json`, hashes de maestra/generados, `site.webmanifest` y ejecución de `node scripts/chatsy/generate-branding-assets.mjs --check` (sin escritura).
- Ejecución de `node scripts/chatsy/check-es-mx-i18n.mjs` y `node scripts/chatsy/check-providers.mjs` (solo lectura; sin credenciales ni red).
- Análisis propio de los catálogos `es-MX` frente a `es-ES`/`en-US`: claves, placeholders/etiquetas, cadenas idénticas a `es-ES`, términos y errores de traducción.
- Inspección de `dist/win-unpacked/resources/app.asar`: top-level, ausencia de `.map`, ausencia de `src/docs/scripts`, búsqueda de rutas locales/secretos en `out/`.
- `Get-FileHash` de `resources/binaries/win32-x64/rg.exe` y su copia de caché frente al SHA-256 documentado.
- Búsqueda de credenciales/secretos y de información local en archivos versionados.

### 2.2 Evidencia reportada por NOVA (no reproducida integralmente aquí)

- `pnpm build`, typecheck, tests dirigidos y empaquetado `electron-builder --win --x64` (ver `CHATSY_STUDIO_BUILD_PROGRESS.md`).
- Arranque aislado del `win-unpacked` y del portable, captura de bienvenida, `es-MX` en UI y SQLite, 6 Skills integradas, 106 servicios.
- Suite de pruebas de proveedores/streaming/ACP/telemetría/updater reportada en `CHATSY_STUDIO_BUILD_PROGRESS.md` y `docs/chatsy/*`.

### 2.3 No ejecutado / pendiente

- No se ejecutó la suite completa de tests, `pnpm typecheck`, build ni empaquetado (por restricción de lectura y porque el entregable es revisión, no repetición de la misión de build).
- No se instaló, desinstaló ni ejecutó el instalador NSIS; no se probó actualización/desinstalación ni registro de protocolos en una VM limpia.
- No se probó la app en Ubuntu x64, X11/Wayland, ni se generaron AppImage/deb/rpm.
- No se probaron conexiones reales con credenciales de CHATSY HOME, Command Code/GOAT, OpenCode ni otros proveedores.
- No se verificó el comportamiento visual de todos los diálogos/ventanas; sólo iconos, recursos empaquetados y consistencia de assets.
- Se observaron procesos `CHATSY STUDIO` activos y `dist/data` con un perfil de prueba creado durante el empaquetado/validación (ver B-01); no se detuvieron procesos ni se borraron datos por restricción de no modificar estado.

---

## 3. Resultado por objetivo de la misión

| # | Objetivo | Estado | Evidencia / conclusión breve |
|---|---|---|---|
| 1 | Verificar cambios vs upstream | ✅ Verificado | 211 archivos: 67 añadidos, 143 modificados, 1 eliminado (`pixel-cherries.png`, imagen de marca heredada). Merge de sync reciente; cambios de código revisados son mayormente branding/seguridad/i18n/UI comercial, sin borrados de código funcional. |
| 2 | Confirmar que no se eliminaron funcionalidades sin autorización | ✅ Cumple con observaciones | `git diff --diff-filter=D` sólo muestra `src/renderer/windows/databaseUpgrade/pixel-cherries.png`. Se retiraron deliberadamente avisos/acciones comerciales y se desactivaron actualizaciones/telemetría; el resto de archivos modificados conserva su lógica. |
| 3 | Conservación de proveedores, agentes, Skills, MCP, plugins y herramientas | ✅ Estático / ⚠️ vivo pendiente | `chatsy:providers:check`: 70 proveedores, 43 OpenAI-compatible, `commandcode` y `opencode` presentes, 67 modelos OpenCode, 0 modelos Command Code empaquetados. Presets/agentes/runtime/paquetes ACP no fueron eliminados. Pruebas reales con credenciales pendientes (M-04). |
| 4 | Revisar retirada de la oferta comercial | ⚠️ Parcial | CTA/recordatorios/paywalls principales eliminados y `default_model.adopt` neutralizado; pero quedan textos promocionales en avisos de cuota, IPC `cherry_cloud.subscription.start` activo, ruta latente `showSubscriptionOffers` y componentes muertos (A-04). |
| 5 | Validar independencia de identidad, configuración, almacenamiento y perfiles | ⚠️ Parcial | `appId com.chatsy.studio`, GUID NSIS propio, protocolo `chatsy://` + alias `cherrystudio://`, userData `ChatsyStudio`/`ChatsyStudioDev`, CHERRY_HOME `~/.chatsy-studio`, logs y resource paths adaptados. Residuales: metadatos de ejecutable/instalador/paquete, enlaces a CherryHQ, descarga de app Mobile CherryHQ, catálogo remoto CherryHQ y otros locales (A-03, M-02, M-03). |
| 6 | Revisar español de México | ⚠️ Parcial | Cobertura completa 7730 renderer + 425 main, 0 placeholders desajustados, 0 `Cherry Studio` exacto y defaults `app.language=es-MX`/`agent.language=Español de México`. Pero sólo 139/7730 cadenas difieren de `es-ES`; persiste la traducción errónea `Automóvil` para esfuerzo de razonamiento `auto` (heredada de upstream) y el resto de idiomas no está rebrandeado (M-01, M-02). |
| 7 | Recursos gráficos e icono oficial | ✅ Cumple | Maestra 1254×1254 + 46 assets/19 destinos validados; `chatsy:branding:check` OK; `build/icon.ico`/`icns` y assets empaquetados coinciden por hash; icono 32×32 extraído de setup/portable/unpacked coincide píxel a píxel (0/1024 diferencias) con `build/icons/32x32.png`; `app.asar` contiene marca CHATSY y chunk `es-mx`. |
| 8 | Actualizaciones: impedir actualizaciones accidentales de Cherry | ⚠️ Parcial | Auto-updater bloqueado por `CHATSY_APP_UPDATES_ENABLED=false` y `electron-builder.yml` ya no tiene `publish` a `releases.cherry-ai.com`; `verifyUpdateCodeSignature:true`. Pero el binario conserva enlaces/UI a releases de CherryHQ, `RELEASE_HISTORY_URL`, puente legacy de Cherry Studio 2.2.2/1.9.12 y un `app-update.yml` generado hacia `doc-haz/chatsy-studio` (A-02). |
| 9 | Revisar seguridad introducida/heredada | ⚠️ Parcial | Mejoras verificadas: telemetría/Sentry/Analytics desactivados, crash reporter local, redacción de claves sensibles en logs. Heredados documentados y no resueltos: credenciales de proveedor en SQLite en claro, secretos de cliente en renderer, CORS `origin:true`, deep links con broadcast por defecto, `safeStorage` Linux `basic_text` (A-05). |
| 10 | Sin credenciales, secretos ni información privada en el repo | ✅ Sin secretos reales / ⚠️ higiene | Sin `.env` versionado ni claves reales; los patrones encontrados son fixtures/tests/URLs/DSN y client IDs upstream; `rg.exe` coincide con hash oficial. Sí hay rutas locales y nombre de usuario en documentación versionada (`doc_haz`, `<local-workspace>`, `C:\Users\...`) y un perfil de prueba en `dist/data` ignorado (M-07/B-01). |
| 11 | Revisar artefactos empaquetados y hashes | ✅ Cumple | `SHA256SUMS.txt` coincide con hashes reales de setup/portable/blockmap/latest; `latest.yml` SHA-512 y tamaño coinciden con el setup; `latest.yml` UTF-8 válido con notas es-MX/zh-CN; artefactos generados desde `3567ed8fe8` (código idéntico a `3dc433dbe7`). |
| 12 | Evaluar metadatos heredados (FileDescription y visuales) | ⚠️ Parcial | Sin icono heredado en artefactos; pero setup/portable muestran `FileDescription="A powerful AI assistant for producer."` y los tres ejecutables `CompanyName=support@cherry-ai.com` / `LegalCopyright=Copyright © 2026 support@cherry-ai.com`; `app.asar/package.json` conserva nombre/author/homepage/description de Cherry; Linux `maintainer: electronjs.org` (A-03). |
| 13 | Revisar ausencia de firma Authenticode | ⚠️ Observación bloqueante para distribución | Setup, portable y `win-unpacked` = `NotSigned`, sin `SignerCertificate`. Impide confianza de publisher/SmartScreen, verificación de firma de actualizaciones y publicación profesional; NOVA lo documenta y no falsificó firma. |
| 14 | Evaluar preparación para Ubuntu x64 | ⚠️ Pendiente / no validado | Documentación de build/pruebas es detallada y el wrapper `run-electron-vite.mjs` es cross-platform; configuración Linux tiene `executableName: chatsy-studio`, desktop entry CHATSY, iconos e `chatsy://`. Faltan build/paquetes/evidencia real; metadata Linux heredada incorrecta (`maintainer`, homepage/author) y sin validación X11/Wayland/GPU/remoto. |
| 15 | Arquitectura futura CHATSY HOME WEB con la misma GUI | ⚠️ Preparación parcial | Existen assets web/PWA y `site.webmanifest` generados, i18n es-MX en renderer y componentes UI reutilizables; pero no hay build web/PWA cableado y el renderer depende fuertemente de `window.api`/IPC/preload Electron y servicios main. No se introdujo un bloqueo nuevo, pero se requiere una capa de transporte/adaptador para web antes de reutilizar la GUI. |

---

## 4. Verificación de cambios y conservación de funcionalidades

- **Diff vs `upstream/main`:** 211 archivos (67 `A`, 143 `M`, 1 `D`). El único borrado es `src/renderer/windows/databaseUpgrade/pixel-cherries.png`, reemplazado por `chatsy-mark.png`. No hay archivos de código fuente eliminados.
- **Naturaleza de los cambios de código:** sustituciones de nombre/marca (`CHATSY STUDIO`), iconos y recursos de marca, wrapper cross-platform `scripts/chatsy/run-electron-vite.mjs`, defaults i18n es-MX, retirada de UI/recordatorios comerciales, bloqueo de actualizador/telemetría, redacción de logs, apertura de `chatsy://` manteniendo `cherrystudio://`, y tests ajustados. Se revisaron los diffs de los servicios tocados (MCP, OAuth, canales, runtime CLI, `AppService`, `ProtocolService`, etc.): no se observó eliminación de lógica funcional fuera del alcance comercial/seguridad declarado.
- **Inventario preservado (estático):** 70 proveedores del registry (43 OpenAI-compatible), presets locales (39, incluidos los 2 retirados conservados), 35 paquetes `agent-runtime*`, agentes built-in, Skills (6 empaquetadas, 17 públicas), MCP (stdio/HTTP/in-process), plugins, canales, backup/restore, acceso remoto y tareas programadas siguen presentes. `node scripts/chatsy/check-providers.mjs` pasa sin red/credenciales.
- **Pendiente de comprobar en vivo:** funcionamiento real de proveedores con credenciales, en particular CHATSY HOME, Command Code (GOAT) y OpenCode; catálogo `commandcode` con 0 modelos empaquetados (requiere `/models`/alta manual); cuota y flujos oficiales. No es un fallo de build, pero estos proveedores no pueden declararse "probados en vivo" todavía.

---

## 5. Hallazgos clasificados

### 5.1 CRÍTICO

#### C-01 — Linux x64 sin validación ni artefactos, pese a paridad obligatoria en v0.1.0

- **Evidencia:** `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md:3` declara "Estado: PENDIENTE DE EJECUCIÓN REAL"; líneas 5–6 indican que **Windows 11 x64 y Ubuntu Linux x64 tienen la misma prioridad desde v0.1.0; Linux no se difiere**. `CHATSY_STUDIO_BUILD_PROGRESS.md:164-165` marca la validación Linux real como pendiente. En `dist/` sólo hay artefactos Windows (`setup.exe`, `portable.exe`, `latest.yml`, `blockmap`); no hay AppImage/deb/rpm ni evidencia de ejecución en Ubuntu, X11, Wayland, GPU o acceso remoto desde Linux.
- **Impacto:** el dictamen global de v0.1.0 no puede ser "estable en Windows y Linux". La preparación estática es razonable (configuración Linux, wrapper cross-platform, documentación), pero no sustituye una validación real.
- **Acción:** ejecutar el plan de `LINUX_VALIDATION_ROG_ALLY_X.md` en la ROG Ally X/Ubuntu x64, registrar hashes/paquetes y corregir lo que surja antes de declarar Linux apto.

### 5.2 ALTOS

#### A-01 — Artefactos sin firma Authenticode

- **Evidencia:** `Get-AuthenticodeSignature` sobre `dist/CHATSY-STUDIO-0.1.0-win-x64-setup.exe`, `dist/CHATSY-STUDIO-0.1.0-win-x64-portable.exe` y `dist/win-unpacked/CHATSY STUDIO.exe` devuelve `NotSigned`, sin `SignerCertificate`. `electron-builder.yml:165` ahora tiene `verifyUpdateCodeSignature: true`, pero no hay certificado configurado. NOVA lo reconoce en `CHATSY_STUDIO_BUILD_PROGRESS.md:148`.
- **Impacto:** Windows SmartScreen/UAC mostrará editor desconocido; no se puede verificar autenticidad/integridad del publisher; cualquier futura canalización de actualizaciones firmadas requerirá publisher/certificado propio; para distribución pública es bloqueante.
- **Acción:** obtener certificado de firma de código para CHATSY, firmar ejecutable/instalador/portable y verificar `Get-AuthenticodeSignature` = `Valid`, timestamp y publisher; mientras tanto, limitar el uso a pruebas internas.

#### A-02 — Rutas y enlaces residuales de actualización/instalación de Cherry Studio

- **Verificado (lo que sí está bloqueado):** `CHATSY_APP_UPDATES_ENABLED = false` en `src/shared/utils/constants.ts:8`; `AppUpdaterService` retorna temprano en `onAllReady`, `performUpdateCheck`, `scheduleNextUpdateCheck`, `queryUpdateAvailability`, `getLatestReleaseNotes`, `getUpgradeReleaseNotes` y `quitAndInstall`; `electron-builder.yml` ya no contiene el feed `https://releases.cherry-ai.com`; `CHATSY_APP_UPDATES_ENABLED=false` está compilado en `out/main` (el texto de la constante/URLs permanece, pero las rutas están guardadas).
- **Residual verificado:**
  - La UI de **Acerca de** (`AboutSettings.tsx`) sigue mostrando el botón "Check Update"/"Buscar actualizaciones", el switch de auto-actualización y el plan de prueba; al pulsar, `app.updater.check_for_update` retorna sin emitir evento de resultado (`AppUpdaterService.checkForUpdates` temprano), por lo que el botón queda sin efecto visible. Los enlaces de versión, repositorio y releases apuntan a `https://github.com/CherryHQ/cherry-studio/releases` / `CherryHQ/cherry-studio`; `AppMenuService.ts:223` también abre releases de CherryHQ; `useAppUpdateHandler.ts:15` usa `GITHUB_RELEASES_URL` de CherryHQ como fallback de descarga manual.
  - El **puente legacy preboot** (`src/main/core/preboot/legacyUpgradeGate.ts`, `src/main/data/migration/legacyBridgeTargets.json`, `legacyBridgeInstaller.ts`) sigue presente y apunta a descargas de Cherry Studio 2.2.2/1.9.12 en `github.com/CherryHQ/cherry-studio` y `gitcode.com/CherryHQ/cherry-studio`. En un perfil nuevo de CHATSY (`ChatsyStudio`) no se activa; en Windows instalado no-portable `getLegacyBridgeEligibility` exige `publisherName` en `app-update.yml` (ausente) y devuelve `prerequisite:false`; pero en Linux AppImage con perfil legacy elegible puede habilitar target/descarga, y el gate sigue siendo una ruta de instalación de Cherry Studio ajena al propósito de un fork independiente.
  - `resources/cherry-studio/release-history.json` conserva **35 entradas**, incluidas 34 notas de versiones Cherry Studio anteriores, aunque el servicio que las lee está desactivado por bandera; `RELEASE_HISTORY_URL` (`https://releases.cherry-ai.com/release-history.json`) permanece en el bundle `out/main`.
  - `dist/win-unpacked/resources/app-update.yml` existe y apunta a `provider: github`, `owner: doc-haz`, `repo: chatsy-studio`, `updaterCacheDirName: cherrystudio-updater`. No apunta a CherryHQ, pero contradice la idea de que no queda configuración de updater en el paquete; el comando de build reportado no usó `--publish never`.
- **Impacto:** no hay instalación automática de actualizaciones de Cherry en el flujo normal (verificado), pero un usuario puede ser dirigido manualmente a releases de CherryHQ o a un puente legacy de Cherry; la UI de actualización parece funcional y no lo es. Riesgo de confusión/instalación accidental y deuda de independencia.
- **Acción:** decidir y ejecutar en el siguiente corte: eliminar/ocultar UI de actualización y enlaces CherryHQ; retirar o desactivar explícitamente el puente legacy (y sus targets) si no hay migración aprobada; eliminar `RELEASE_HISTORY_URL`/notas Cherry o redirigirlas a canal CHATSY; fijar `--publish never` y generar `app-update.yml` sólo cuando exista canal/firma propios; actualizar `updaterCacheDirName`/identidad.

#### A-03 — Metadatos heredados de Cherry en ejecutables, instalador, paquete y Linux

- **Evidencia medida en artefactos:**
  - `dist/CHATSY-STUDIO-0.1.0-win-x64-setup.exe` y `...-portable.exe`: `ProductName=CHATSY STUDIO`, `ProductVersion=0.1.0`, pero `FileDescription=A powerful AI assistant for producer.` (heredado de `package.json.description`), `CompanyName=support@cherry-ai.com`, `LegalCopyright=Copyright © 2026 support@cherry-ai.com`, `Language=Inglés (Estados Unidos)`.
  - `dist/win-unpacked/CHATSY STUDIO.exe`: `ProductName=CHATSY STUDIO`, `FileDescription=CHATSY STUDIO`, pero `CompanyName=support@cherry-ai.com`, `LegalCopyright=Copyright © 2026 support@cherry-ai.com`.
  - `app.asar/package.json`: `name: "CherryStudio"`, `description: "A powerful AI assistant for producer."`, `author: "support@cherry-ai.com"`, `homepage: "https://github.com/CherryHQ/cherry-studio"`; `electron-builder.yml` Linux conserva `maintainer: electronjs.org`; `package.json` conserva `homepage`/`author` de Cherry.
  - La UI de "Acerca de" y menús conserva enlaces a sitio/documentación/empresa/ediciones/feedback de Cherry (`cherryai.com`, `CherryHQ/cherry-studio`); `MCP OAuth` usa `DEFAULT_CLIENT_URI = https://cherryai.com` y `DEFAULT_MCP_OAUTH_CLIENT_METADATA_URL = https://cherryai.com/oauth/client-metadata.json` aunque el `client_name` ya sea `CHATSY STUDIO`.
  - Otros locales distintos de `en-US`/`es-MX` conservan 64–72 cadenas con "Cherry Studio" en renderer y 20–24 en main (p. ej. `zh-cn.json`, `es-es.json`).
- **Impacto:** propiedades de archivo visibles para cualquier usuario y metadatos de paquetes Linux muestran identidad/contacto de Cherry; contradice la independencia de identidad y puede confundir soporte, firma y atribución. NOVA sólo documentó `FileDescription`; no documentó `CompanyName`, `LegalCopyright`, `author/homepage`, `maintainer` ni metadatos de otros idiomas.
- **Acción:** definir valores propios (empresa, copyright, descripción, homepage, soporte, maintainer Linux) y aplicarlos en `package.json`/`electron-builder.yml` y extras de metadatos; rebuild y revalidar `VersionInfo` de los 3 binarios y metadatos `.deb`/`.rpm`; revisar locales restantes (decisión de producto: traducir marca o mantener atribución legal separada).

#### A-04 — Retirada comercial todavía parcial

- **Verificado:** se eliminaron fila/recordatorio de suscripción en `UserAccountPanel`, punto en `UserAccountMenu`, `SubscriptionSettings` de `ProfileSettings`, botones de planes en ajustes de conexión remota, oferta por defecto en `ModelSettings`/selector, y el handler `cherry_cloud.default_model.adopt` devuelve `false`.
- **Residual:**
  - `ProviderQuotaNotice` conserva el texto `chat.input.quota_notice.provider_quota`, que en es-MX dice "…o suscríbete a Cherry AI para continuar" (y equivalente en inglés), aunque ya no tenga botón de suscripción.
  - `CherryCloudQuotaNotice` conserva `lockedMessages.subscription_required` ("Suscríbete para usar este modelo") para errores de cuota/suscripción.
  - `src/main/ipc/handlers/cherryCloud.ts:37-38` mantiene activo `cherry_cloud.subscription.start` y abre el portal de planes (`CherryCloudService.startSubscription`); cualquier renderer con acceso IPC podría invocarlo aunque la UI principal ya no lo muestre.
  - `CherryCloudModelSelector.tsx` conserva importación y ramas `startCherryCloudSubscription`/`subscribeEntry` si se pasa `showSubscriptionOffers={true}`; actualmente ningún llamador lo pasa en `true` (verificado por búsqueda), por lo que la oferta está latente, no eliminada.
  - `SubscriptionSettings.tsx`, `useCherryCloudSubscriptionReminder.ts`, `subscriptionSheetStore`/servicios relacionados quedan como código muerto o parcialmente sin montar; la ruta `/settings/subscription` sigue redirigiendo a `/settings/profile`.
- **Impacto:** no se cumple todavía "eliminación completa de la oferta comercial": quedan mensajes que promocionan la suscripción y una puerta IPC/portal accesible, además de deuda de mantenimiento y riesgo de reactivación accidental.
- **Acción:** retirar textos promocionales, desregistrar o bloquear `cherry_cloud.subscription.start`, eliminar la rama de oferta pagada y el código muerto reversible cuando se apruebe; añadir test que garantice que ninguna ruta de UI/IPC abre planes de pago.

#### A-05 — Riesgos de seguridad heredados no resueltos para distribución pública

- **Confirmado/documentado:** credenciales de proveedor en `user_provider.apiKeys`/`authConfig` como JSON en SQLite sin cifrado; secretos de cliente OAuth de proveedores en `import.meta.env` del renderer si se configuran en build; CORS del Unified Gateway `origin: true` (`src/main/features/apiGateway/app.ts:108-110`); deep links con broadcast por defecto (`ProtocolService.ts`, `TODO(security)`); `safeStorage` en Linux sin keyring (`basic_text`). Están descritos en `docs/chatsy/SECURITY.md:41-52` como heredados, no corregidos.
- **Impacto:** aceptables sólo si v0.1.0 se limita a pruebas internas y el propietario asume el riesgo; incrementan superficie si se publica en red/LAN o se comparten perfiles/backups. Son riesgos heredados de upstream, no regresiones introducidas por el fork.
- **Acción:** registro formal de aceptación temporal o mitigación antes de release pública; priorizar cifrado de credenciales, restricción CORS/allowlist de deep links y documentación de Linux sin keyring.

### 5.3 MEDIOS

#### M-01 — Calidad de es-MX: cobertura buena, adaptación regional superficial y errores heredados

- **Verificado:** 7.730 claves renderer y 425 main; 0 faltantes/sobrantes/vacías; 0 desajustes de placeholders/etiquetas HTML (comprobación independiente); 0 cadenas con "Cherry Studio" exacto; `es-es.json` de upstream intacto; `app.language` default `es-MX` y `agent.language` default `Español de México` en `preferenceSchemas.ts` (`:788`, `:808`); `chatsy:i18n:check` pasa.
- **Debilidades:** sólo **139 de 7.730** cadenas renderer difieren de `es-ES` (24 de 425 en main); las adaptaciones son sustituciones léxicas puntuales (computadora, celular, mouse, video, costo, presionar), no una revisión editorial integral. Se detectó un error de traducción visible: `assistants.settings.reasoning_effort.auto` y `agent.config_tool.reasoning.auto` traducen **"auto" como "Automóvil"** (debería ser "Automático"); el error viene heredado de `es-ES` pero afecta al valor por defecto es-MX. El script `check-es-mx-i18n.mjs` no valida placeholders ni calidad semántica.
- **Impacto:** la interfaz es comprensible y completa, pero no cumple al 100% el criterio "evitar español de España"/calidad mexicana y muestra una opción claramente errónea.
- **Acción:** corregir "Automóvil" → "Automático" en es-MX (y reportar upstream), revisar términos y fraseo de las cadenas más visibles; ampliar el script de validación para placeholders y allowlist de términos.

#### M-02 — Descarga de app Android y locales no rebrandeados

- **Evidencia:** en es-MX, `deviceConnections.download.heading` = "Descargar CHATSY STUDIO" y `deviceConnections.showcase.title` = "CHATSY STUDIO en tu celular"; pero `src/main/utils/mobileAppDownload.ts:14-15,35` consulta `CherryHQ/cherry-studio-app` en GitHub/GitCode y descarga el APK oficial de Cherry Studio. El resto de locales (17 idiomas) conserva "Cherry Studio" en decenas de claves.
- **Impacto:** el flujo de conexión de dispositivos ofrece instalar/descargar la app Cherry, no una app CHATSY; si el usuario cambia idioma, reaparece el nombre Cherry Studio. Puede ser transitorio mientras Mobile no se modifique, pero debe declararse como pendiente y no anunciarse como CHATSY.
- **Acción:** desactivar/rotular como "Cherry Studio (temporal)" el enlace mobile hasta que exista app CHATSY, o apuntar a un canal propio; decidir política de rebranding de locales restantes.

#### M-03 — Dependencias de red/servicios Cherry que permanecen activas (independencia parcial)

- **Evidencia:** `ProviderRegistryUpdaterService.ts:34-35,86-97` se ejecuta en builds empaquetados: `setTimeout(check, 30s)` al arrancar y luego cada 6 h descarga `models.json`/`provider-models.json` desde `raw.githubusercontent.com/CherryHQ/cherry-studio` o `raw.gitcode.com/CherryHQ/...` (validados con Zod/manifiesto, catálogo de sólo datos). `CherryInModelSyncService`/cuenta Cherry Cloud/`CherryAI` siguen como integraciones de proveedor. `CherryDiagnosticUploadClient` y `FeedbackDialog`/`DiagnosticBundlePanel` conservan email `support@cherry-ai.com` y GitHub `CherryHQ/cherry-studio` para acciones manuales; `mcp/oauth/provider.ts:26-28` usa `https://cherryai.com/oauth/client-metadata.json`/`DEFAULT_CLIENT_URI` pese al nombre CHATSY.
- **Impacto:** aunque no son telemetría automática (Sentry/Analytics están desactivados por bandera), el producto sigue contactando CherryHQ para catálogo de modelos y acciones manuales; con el tiempo puede romperse si upstream cambia ramas/URLs y complica una independencia estricta. No se observó envío de credenciales en la actualización de catálogo.
- **Acción:** decisión del propietario por servicio: mantener (documentar en privacidad/independencia), desactivar o autohospedar; como mínimo, no presentar estos servicios como propios y revisar `MCP OAuth` metadata.

#### M-04 — Validación en vivo de proveedores y ToS pendiente

- **Evidencia:** `docs/chatsy/PROVIDERS_VALIDATION.md` lo declara explícitamente; `check-providers.mjs` sólo valida inventario/estructura. `commandcode` tiene 0 modelos empaquetados (`opencode=67`), por lo que GOAT/Command Code requiere `/models`/alta manual y prueba real; no hay credenciales en el repo ni pruebas reales de streaming/tool calling/cuota/ACP.
- **Impacto:** no puede afirmarse compatibilidad funcional en vivo ni cumplimiento ToS verificado; el código existente parece correcto estáticamente.
- **Acción:** ejecutar la matriz de `PROVIDERS_VALIDATION.md` con cuentas del propietario (CHATSY HOME, Command Code GOAT, OpenCode), registrar evidencia y revisar términos de uso antes de anunciar soporte.

#### M-05 — Instalación/desinstalación/actualización Windows no probadas de extremo a extremo

- **Evidencia:** el propio PROGRESS (`:161`) confirma que no se ejecutó la instalación/desinstalación real del NSIS; no hay prueba de actualización desde/hacia feed propio, ni de registro de `chatsy://`/`cherrystudio://`, accesos directos, desinstalador o migración tras upgrade. Esta revisión tampoco lo ejecutó por restricción.
- **Impacto:** el artefacto existe y arranca desempaquetado/portable según NOVA, pero el ciclo de vida instalado (el que usará el usuario) sigue sin evidencia de aceptación.
- **Acción:** VM Windows limpia: instalar, primer arranque, comprobar `%APPDATA%\ChatsyStudio`, iconos, accesos directos, deep links, desinstalar, reinstalar y verificar ausencia de datos/registro de Cherry; repetir en usuario no administrador.

#### M-06 — Build/empaquetado sin `--publish never` explícito y configuración de updater auto-generada

- **Evidencia:** `CHATSY_STUDIO_BUILD_PROGRESS.md:144` documenta `pnpm exec electron-builder --win --x64` sin `--publish never`; el resultado genera `dist/latest.yml` y `dist/win-unpacked/resources/app-update.yml` (GitHub `doc-haz/chatsy-studio`, cache `cherrystudio-updater`). No hay evidencia de push/publicación (y esta revisión verificó que no se pidió push), pero el procedimiento no garantiza que un entorno con token no publique accidentalmente.
- **Impacto:** riesgo operativo de publicación accidental/no controlada y de que se active un canal de actualización no firmado si alguien cambia la bandera.
- **Acción:** fijar `--publish never` en scripts/documentación, configurar `publish` vacío/explícito o deshabilitar generación de `app-update.yml` hasta tener feed propio firmado, y eliminar el nombre de caché heredado.

#### M-07 — Higiene de información local en documentación versionada

- **Evidencia:** `docs/chatsy/NORTON_DETECTIONS.md:24-30,79` incluye `%USERPROFILE%\...` y rutas `<local-workspace>\...`; `CHATSY_STUDIO_BUILD_PROGRESS.md` incluye rutas locales del entorno. No se encontraron tokens, claves privadas reales ni contraseñas; los `-----BEGIN PRIVATE KEY-----` corresponden a fixtures/pruebas/parser de Vertex (no claves), y `support@cherry-ai.com` es el contacto upstream.
- **Impacto:** privacidad/higiene si el repositorio se comparte o publica; no bloquea el build.
- **Acción:** sanitizar rutas/usuarios locales en documentación pública y separar evidencia local del repo.

### 5.4 BAJOS

- **B-01 — `dist/data` contiene un perfil de prueba y hay procesos activos:** en `dist/data` quedaron `Data/cherrystudio.sqlite` (+ WAL de ~2,9 MB), `Preferences`, `Cache`, `version.log` (`0.1.0|win|prod|packaged|portable|...`), etc., fuera de `SHA256SUMS.txt` y de `latest.yml`. Al momento de la revisión había procesos `CHATSY STUDIO` en ejecución desde `dist/win-unpacked`; no se detuvieron ni borraron. Limpiar `dist/data`, cerrar procesos de prueba y no distribuir la carpeta `dist/` completa.
- **B-02 — Código/recursos residuales:** `SubscriptionSettings.tsx`, `useCherryCloudSubscriptionReminder.ts`, `cherry-text-logo.svg` (sin referencias en código y no incluido en `app.asar`), 35 entradas en `resources/cherry-studio/release-history.json` (notas antiguas de Cherry) y assets web/PWA `generated/web/*` + `site.webmanifest` presentes pero sin build web/PWA que los consuma. No son fallos funcionales, pero aumentan confusión/mantenimiento.
- **B-03 — UX de actualización engañosa:** en builds instalados, "Acerca de" muestra botón de comprobar actualización y switches de auto-actualización/plan de prueba que no tienen efecto mientras la bandera está en `false`; en portable el botón se oculta por `isPortable`.
- **B-04 — `resources/cherry-studio/release-history.json` y metadatos de build:** el archivo conserva nombre de carpeta y notas Cherry; `electron-builder.yml` conserva comentarios/descripciones en inglés y `app-update.yml` nombre de caché `cherrystudio-updater`.
- **B-05 — Preparación web:** `generated/web/site.webmanifest` referencia `/icon-192.png` etc. y existe material visual; no hay `manifest`/service worker en el renderer Electron ni entry web. Es preparación de activos, no una app web funcional.

### 5.5 INFORMATIVOS / VERIFICACIONES POSITIVAS

- **I-01 Integridad de artefactos:** `SHA256SUMS.txt` coincide exactamente con:
  - setup `67fbf4680a4c9a4f3cba8e54d594831c8079dfecfeb7c07d1086682ed1d2138b` (334.795.344 bytes)
  - portable `ca64e5067ed7ca46c841a8af874c0234e795aff4637825f3799a4e9a15d03808` (334.263.491 bytes)
  - blockmap `284c800a05873b9e95e45f74fc790c0699b562d618cc9796ea7abba123dc3104` (349.689 bytes)
  - `latest.yml` `ce0e775f8b27b78902221af55e691acf69748c9837be5b0ab4000e1e01011ceb` (2.564 bytes)
  - SHA-512 del setup = `ImukMFy0UZpB3GeiQHTaCIRBEcpdH9zowB1xkznmncWcKLDLq8hCj7VtwgAffQpQpti2McrBuei+XUbjgs7Sog==`, idéntico al `sha512` de `latest.yml`; tamaño `334795344` coincide. `latest.yml` contiene UTF-8 válido con notas es-MX/zh-CN y `releaseDate`, sin caracteres de reemplazo.
- **I-02 Icono oficial:** `generate-branding-assets.mjs --check` reporta 46 assets y 19 recursos OK; `build/icon.ico`, `build/icon.icns`, `build/icons/*`, `logo.png`, `favicon.ico` y `chatsy-mark.png` coinciden por SHA-256 con los generados; el icono 32×32 extraído de los 3 ejecutables coincide 0/1024 píxeles con `build/icons/32x32.png`; `app.asar` contiene `out/renderer/assets/chatsy-mark-*.png` y `resources/chatsy-branding`.
- **I-03 Sin secretos en artefactos/repo:** no se hallaron tokens/claves reales, `.env` versionado ni mapas de fuentes (`*.map`) en `app.asar`; el `app.asar` sólo incluye `node_modules`, `out`, `plugins`, `resources`, `package.json` y configuraciones de test, no `src`, `docs`, `scripts` ni `migrations`. Apariciones de `BEGIN PRIVATE KEY` en `out/main` son cadenas del parser de credenciales Vertex, no claves. `resources/binaries/win32-x64/rg.exe` y la caché tienen SHA-256 `f162b54de2adfc72d78adb1dbada2dedda111ae0a5e2f6e9500f4f909664c5d2`, igual al release oficial documentado.
- **I-04 Controles de seguridad aplicados:** `CHATSY_TELEMETRY_ENABLED=false`; `AnalyticsService`, `ErrorReportingService`, `sentry` main/renderer no inicializan; `crashReporter` local sin `submitURL`; `LoggerService` redacta claves sensibles en objetos; `verifyUpdateCodeSignature` restaurado a `true`; identidad remota con `safeStorage`/0600 fuera de Linux sin keyring. Firmas/edición/permisos de terceros no se alteraron.
- **I-05 Identidad independiente (código):** `appId com.chatsy.studio`, GUID `9d3c3f64-2b7e-5b41-8f8d-7a1e6c9b2f30`, `CHERRY_HOME` `~/.chatsy-studio`, userData `ChatsyStudio`/`ChatsyStudioDev`, logs bajo userData, protocolo `chatsy://` + alias `cherrystudio://`; títulos de ventanas visibles, tray, notificaciones, pantallas de arranque/upgrade y app.asar usan marca CHATSY; `pixel-cherries.png` eliminado.
- **I-06 Rendimiento/entrega:** artefactos generados desde `3567ed8fe8`; HEAD `3dc433dbe7` sólo añade documentación. No se encontró evidencia de push, release o publicación.

---

## 6. Requisitos pendientes para considerar v0.1.0 estable

### 6.1 Windows x64

| ID | Requisito | Bloquea release pública | Referencia |
|---|---|---|---|
| W-01 | Firmar setup, portable y ejecutable con certificado Authenticode propio; verificar `Valid`, timestamp y SmartScreen | Sí | A-01 |
| W-02 | Corregir metadatos propios (`FileDescription`, `CompanyName`, `LegalCopyright`, `author`, `homepage`, `description`, `maintainer` Linux); reconstruir y verificar `VersionInfo` de los 3 binarios y `app.asar/package.json` | Sí | A-03 |
| W-03 | Eliminar/ocultar UI de actualización y enlaces a releases/repositorios de Cherry; retirar o desactivar explícitamente el puente legacy y `legacyBridgeTargets`; eliminar `RELEASE_HISTORY_URL`/historial Cherry o redirigir a canal propio; configurar `--publish never` y `app-update.yml` propio | Sí | A-02, M-06 |
| W-04 | Completar retirada comercial: quitar textos "suscríbete a Cherry AI"/"Suscríbete para usar este modelo", desactivar IPC `cherry_cloud.subscription.start`, retirar rama `showSubscriptionOffers` y código muerto; test de no-regresión | Sí (criterio de alcance) | A-04 |
| W-05 | Corregir "Automóvil" → "Automático" y revisar calidad es-MX; decidir/hacer rebranding de locales restantes; actualizar chequeo de placeholders | Recomendado antes de release | M-01, M-02 |
| W-06 | Prueba E2E en VM Windows limpia: instalación NSIS, primer arranque, `%APPDATA%\ChatsyStudio`, accesos directos, deep links `chatsy://`/`cherrystudio://`, desinstalación, reinstalación; confirmar ausencia de datos/registro Cherry | Sí | M-05 |
| W-07 | Aceptar formalmente o mitigar riesgos heredados A-05 (credenciales SQLite, secretos renderer, CORS, deep links, Linux keyring) antes de exponer en red | Sí para distribución pública | A-05 |
| W-08 | Validar en vivo con credenciales: CHATSY HOME, Command Code GOAT, OpenCode; catálogo/modelos/cuota/streaming/tool calling/ACP y revisión ToS | Sí para anunciar soporte | M-04 |
| W-09 | Limpiar `dist/data`, cerrar procesos de prueba y regenerar hashes/notas de entrega tras los cambios anteriores | Sí para entrega | B-01 |
| W-10 | Sanitizar rutas/usuarios locales en documentación si el repo será compartido | No (higiene) | M-07 |

### 6.2 Linux x64 (Ubuntu / ROG Ally X)

| ID | Requisito | Bloquea release Linux | Referencia |
|---|---|---|---|
| L-01 | Ejecutar build y pruebas reales en Ubuntu x64 (X11 y Wayland), documentando versiones, comandos, logs, GPU AMD/NVIDIA y resultados | Sí | C-01 |
| L-02 | Generar y validar AppImage, deb y rpm x64; registrar SHA-256, tamaños, `file`, metadatos `dpkg-deb`/`rpm -qip` y ausencia de procesos residuales | Sí | C-01 |
| L-03 | Corregir metadatos Linux (`maintainer`, homepage, author, description) y verificar `.desktop` (`Name=CHATSY STUDIO`, `StartupWMClass=chatsy-studio`, `Exec`, `MimeType` `chatsy`/`cherrystudio`), iconos y temas | Sí | A-03 |
| L-04 | Validar en Linux: userData `~/.config/ChatsyStudio` / `XDG_CONFIG_HOME`, logs, es-MX por defecto, SQLite/migración, Skills, proveedores, acceso remoto/Gateway, terminal/Computer Use/GPU/sandbox y deep links AppImage | Sí | C-01, L-01 |
| L-05 | Replicar en Linux la limpieza de actualizaciones/legacy bridge/enlaces Cherry y confirmar que ningún paquete Linux ofrece descargas/actualizaciones de Cherry Studio | Sí | A-02 |
| L-06 | Añadir evidencia de `chatsy:branding:check`, `chatsy:i18n:check`, `chatsy:providers:check` y regresión funcional en ese entorno | Sí | L-01 |

### 6.3 Recomendaciones de arquitectura para CHATSY HOME WEB (no bloqueantes de v0.1.0)

- Los recursos visuales web/PWA (`generated/web/`, `site.webmanifest`) y los catálogos es-MX están listos para reutilizarse, pero el renderer actual está acoplado a Electron (`window.api`, preload, IPC, servicios main). Antes de CHATSY HOME WEB conviene extraer una capa de transporte/API (interfaz común para IPC Electron y HTTP/WebSocket) y un entry/build web que reutilice `src/renderer`/`packages/ui` e i18n sin duplicar cadenas.
- Evitar que la marca o los textos dependan de APIs de Electron/main; mantener `es-MX` como fuente única para web y desktop.

---

## 7. Conclusión y siguiente paso

CHATSY STUDIO v0.1.0 Windows x64 es un **candidato funcional y trazable**: el empaquetado es íntegro, los hashes coinciden, la identidad CHATSY está aplicada en rutas, appId, protocolo, iconos y UI principal, la retirada comercial avanzó en los flujos principales, las actualizaciones automáticas de Cherry están bloqueadas por código y la telemetría está desactivada. La conservación estática de proveedores, agentes, Skills, MCP y herramientas es satisfactoria, y la construcción es reproducible según la evidencia aportada.

No obstante, **no debe publicarse como v0.1.0 estable ni anunciarse en Linux** hasta cerrar los requisitos de §6.1 y §6.2, en especial: validación real en Ubuntu x64, firma Authenticode, limpieza de metadatos y enlaces/actualizaciones heredados de Cherry, cierre total de la oferta comercial residual y pruebas de instalación/desinstalación en VM limpia. El dictamen es **APROBADO CON OBSERVACIONES** para Windows x64 como candidato de validación interna, con **NO APROBADO para release pública/Linux** en el estado actual.

*Fin de la revisión de aceptación.*

