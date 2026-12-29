# CHATSY STUDIO 0.4.0 — Diagnóstico funcional mediante CDP

| Campo | Valor |
|---|---|
| **Agente** | EXTRA |
| **Fecha** | 2026-12-22 |
| **Objetivo** | Diagnóstico funcional de CHATSY STUDIO 0.4.0 sobre copia aislada con datos sintéticos usando la metodología CDP validada |
| **Artefacto probado** | `CHATSY-STUDIO-0.4.0-win-x64-portable.zip`, SHA-256 `4b8ae9c90c8122e2c0f45d0bfb5e14938178d94626b3e849e6e1802e1522667c` (coincide con el informe de release v0.4.0) |
| **Entorno** | Windows 11 Pro x64; Electron 45.8.2; Chromium 156.0.8078.159; CDP 1.3; Playwright 1.62.1; `ws` 8.23.1 |
| **Aislamiento** | ZIP extraído a carpeta temporal con `chatsy-data` sintético nuevo (CDP en puerto 9380). No se copiaron datos del propietario; no se modificó la instalación personal, el worktree de MAGNA ni código de producción |
| **Herramientas conservadas** | `docs/chatsy/cdp-tools/` (scripts reutilizables y README del transporte filtrado, fuera de código de producción) |
| **Evidencia** | `docs/chatsy/evidence/cdp-functional-040/` |

**DICTAMEN: FUNCTIONAL DIAGNOSTIC READY**

---

## 1. Resumen ejecutivo

Se recorrieron las **27 páginas de configuración**, las vistas principales de **Chat, Trabajo, Tareas programadas, Extensiones**, proveedores, modelos locales, asistentes/agentes y los diálogos asociados, con captura de consola, excepciones y red desde el arranque. **No se detectaron defectos P0 ni P1** en los flujos ejercitados. Se consolidaron **6 defectos P2 y 3 observaciones P3** agrupadas por causa raíz.

- **Sin consumo de APIs comerciales ni solicitudes externas:** durante el arranque y todo el recorrido no se observaron peticiones HTTP/HTTPS salientes; los recursos fueron `file://` y comunicación IPC local. Los catálogos remotos, CherryIN y anuncios oficiales permanecen desactivados por defecto y no contactaron red.
- **Arranque limpio:** 0 errores/warnings de consola del renderer, 0 excepciones, 0 fallos de red en los primeros 12 s capturados desde antes de que el renderer iniciara (4 mensajes `info`/`timeEnd` solamente).
- **Configuración:** 27/27 páginas encontradas y navegables; 0 imágenes rotas visibles; estados vacíos legítimos en Prompts, Archivo y Tareas programadas.
- **Defectos principales:** claves i18n sin traducir visibles en Configuración → General; catálogo de asistentes predefinidos en inglés y placeholder defectuoso; residuos visibles de servicios CherryHQ (CherryIN, destino `skills.cherryin.ai`, toggle «Oficiales» que enciende anuncios de `api.cherry-ai.com`); banner del Almacén de credenciales que se superpone al composer y al botón Enviar en perfil nuevo; errores de consola/DataApi al leer API keys con Vault no inicializado; textos/aria-label menores sin traducir.

---

## 2. Inventario consolidado de defectos

> Criterio de prioridad: **P0** impide usar/pierde datos; **P1** funcionalidad importante defectuosa; **P2** visual, traducción o UX; **P3** advertencia técnica sin impacto funcional demostrado. Mensajes repetidos se agrupan por causa raíz; no se cuentan mensajes de consola individualmente.

### P2 — Defectos funcionales/UX/traducción

#### FT-01 — Claves i18n visibles en Configuración → General (sección de catálogos remotos) — **P2**

- **Síntoma:** la sección nueva de privacidad muestra literalmente `settings.privacy.remote_catalogs.section` como título y `settings.privacy.remote_catalogs.title` como etiqueta del switch; el tooltip usa `settings.privacy.remote_catalogs.description`. Genera 24 errores de consola por recorrido (`[I18N] Missing key: ...`) y 84 entradas `error` acumuladas en los logs de la app tras varias visitas (42 `title`, 21 `section`, 21 `description`).
- **Causa raíz:** los textos se referencian en `src/renderer/pages/settings/GeneralSettings/GeneralSettings.tsx:596-605`, pero las tres claves no existen en ningún catálogo de idioma (ni `es-mx.json` ni `en-us.json`; búsqueda sin coincidencias en `src/renderer/i18n/locales/`). El chequeo i18n actual no detecta claves usadas en código ausentes de los catálogos.
- **Evidencia:** `evidence/cdp-functional-040/02-general-missing-i18n-keys.png`; `settings-traversal.json` página `general` (`i18nKeys`) y eventos.
- **Propuesta:** añadir las tres claves a los catálogos (al menos `es-mx`, `es-es`, `en-us`, idealmente todos) con texto claro de privacidad; opcionalmente ampliar el chequeo i18n para verificar claves usadas vs. catálogo.

#### FT-02 — Catálogo de asistentes predefinidos en inglés y placeholder/etiquetas mal traducidos — **P2**

- **Síntoma:** en el modal **Agregar asistente** (Chat → Agregar asistente) aparecen decenas de asistentes predefinidos con nombres y prompts en inglés (`Product Manager`, `Strategy Product Manager`, `Community Operations`, `Content Operations`, `Merchant Operations`, `Sales Operations`, `Business Data Analysis`, `Beautiful Article Layout`, `Viral Copywriting`, `Career Guidance`, etc.) dentro de la interfaz en `es-MX`. El buscador muestra `Asistentes de búsqueda…` (traducción invertida) y el filtro `Asistentes de filtro`.
- **Causa raíz:** `src/renderer/hooks/useAssistantCatalogPresets.ts:148` selecciona `agents-en.json` para cualquier idioma distinto de `zh-CN`; no existe catálogo localizado para `es-MX` (`resources/data/agents-en.json` / `agents-zh.json`). Las traducciones defectuosas están en `src/renderer/i18n/locales/es-mx.json:4924-4925` (`selector.assistant.filter` / `selector.assistant.search_placeholder`; `es-es` presenta el mismo placeholder).
- **Evidencia:** `evidence/cdp-functional-040/04-add-assistant-english-presets.png`; salida de `probe-core-flows.cjs` (`addAssistant`).
- **Propuesta:** localizar el catálogo de asistentes para `es-MX` o limitar el catálogo a presets traducidos/CHATSY por defecto; corregir a `Buscar asistentes…` y `Filtrar asistentes`. Revisar si el catálogo masivo heredado debe seguir expuesto en CHATSY.

#### FT-03 — Proveedor CherryIN visible y seleccionable (residuo de servicio CherryHQ) — **P2**

- **Síntoma:** en **Servicio de modelos** la lista de proveedores incluye `CherryIN` con logo propio; al seleccionarlo se muestra el panel con **«Autorizar con CherryIN»**, «Haz clic aquí para obtener la clave» y dirección API `https://open.cherryin.net`. El switch está apagado por defecto y no se realizó ninguna petición de red al seleccionarlo, pero es una integración visible y configurable con un servicio propietario de CherryHQ.
- **Causa raíz:** el preset permanece en `packages/provider-registry/data/providers.json:6-38` (`id: "cherryin"`, `baseUrl: https://open.cherryin.net`, enlaces a `open.cherryin.ai`) y el registro IPC/renderer conserva `cherryin` (`src/shared/utils/systemProviderId.ts`, `src/renderer/i18n/label.ts`, esquemas `cherryin.sign_in`/`get_balance`); no fue retirado en la limpieza de independencia de v0.4.0.
- **Evidencia:** `evidence/cdp-functional-040/03-provider-cherryin.png`; `diagnostic-summary.json`.
- **Propuesta:** retirar/ocultar el preset `cherryin` y sus flujos de autorización/saldo si CHATSY mantiene independencia de servicios CherryHQ; si se decide conservar como proveedor de terceros, sacarlo de la categoría de servicios propios y documentarlo. No se probó el login para evitar llamadas externas.

#### FT-04 — Consentimiento de catálogos remotos: destino `skills.cherryin.ai` y frase en inglés — **P2**

- **Síntoma:** la pantalla **Extensiones** muestra la puerta de consentimiento (correctamente desactivada por defecto, sin red) con la lista de destinos que incluye `skills.cherryin.ai` y la frase literal en inglés `custom subscription URLs added by the user` entre cadenas en español.
- **Causa raíz:** `src/renderer/components/extensions/RemoteCatalogConsent.tsx:10-19` mantiene `skills.cherryin.ai` y la cadena inglesa hardcodeada en `REMOTE_CATALOG_DESTINATIONS`.
- **Evidencia:** `evidence/cdp-functional-040/05-extensions-consent-gate.png`; `probe-core-flows.cjs` (`extensions`).
- **Propuesta:** retirar el destino CherryHQ si el catálogo remoto de CHATSY no lo incluye; mover la frase a i18n y traducirla (p. ej. «URLs de suscripción personalizadas añadidas por el usuario»). Mantener el consentimiento por defecto en `false`.

#### FT-05 — Toggle «Oficiales» en Notificaciones activa anuncios oficiales de CherryHQ — **P2**

- **Síntoma:** en **Configuración → Notificaciones** aparece el interruptor **«Oficiales»** (desactivado por defecto) sin indicar que controla anuncios de CherryHQ. Si se activa, el servicio main `OfficialAnnouncementService` consulta `https://api.cherry-ai.com/api/announcements` y crea notificaciones/avisos `official`. No hubo red en la prueba porque la preferencia está en `false`.
- **Causa raíz:** `src/main/services/OfficialAnnouncementService.ts:72,134` y `src/renderer/components/ConversationNotificationRuntime.tsx` conservan la categoría `official`; la preferencia `app.notification.center.official.enabled` sigue expuesta en la UI (`preferencesSchemas.ts`, `es-mx.json:4119`). El test de aislamiento sólo verifica el valor por defecto `false`, no la ausencia del servicio.
- **Evidencia:** `evidence/cdp-functional-040/06-notifications-official-toggle.png`; fuente citada.
- **Propuesta:** para independencia de servicios Cherry, eliminar/ocultar el toggle y el servicio de anuncios CherryHQ (o, como mínimo, etiquetarlo explícitamente como tercero y mantenerlo desactivado). Verificar ausencia de llamadas con red interceptada.

#### FT-06 — Banner del Almacén de credenciales se superpone al composer y bloquea visualmente el botón Enviar — **P2**

- **Síntoma:** en un perfil nuevo con Vault sin inicializar, el aviso flotante **Almacén de credenciales** (esquina inferior derecha) aparece encima del campo de mensaje, el selector de modelo y el botón **Enviar**. Medición DOM en la copia aislada: banner `(x=988, y=689, w=384, h=118)`; editor `(x=477, y=717, w=750, h=46)`; botón Enviar `(x=1190, y=768, w=30, h=30)`; las tres intersecciones son verdaderas. El clic sobre la zona del botón Enviar queda interceptado por el banner mientras esté visible; se oculta con «Después».
- **Causa raíz:** `src/renderer/components/credentials/CredentialVaultPanel.tsx:367-...` (`CredentialVaultBanner`) usa `fixed right-4 bottom-4 z-40` sin reservar espacio ni posicionarse por encima del composer.
- **Evidencia:** `evidence/cdp-functional-040/01-vault-banner-overlap.png`; `diagnostic-summary.json` (`vault_banner_overlap`).
- **Propuesta:** anclar el banner arriba del composer (p. ej. `bottom` calculado sobre la altura del composer) o integrarlo como aviso en la barra superior/panel lateral; comprobar que no intercepta controles del composer ni del selector de modelo.

### P3 — Advertencias técnicas / pulido

#### FT-07 — Errores de consola/DataApi al consultar API keys con Vault no inicializado o bloqueado — **P3**

- **Síntoma:** abrir **Modelos Locales**, **OCR**, **Agregar asistente** o seleccionar **CherryIN** dispara consultas `GET /providers/{chatsy-home|zhipu|cherryin}/api-keys` que fallan con `Configura una contraseña maestra para el almacén de credenciales` y se registran como `console.error` en el renderer y `error` en logs main (`DataApi:Server` / `DataApiService`). En el recorrido no se observó impacto funcional visible: las páginas renderizan, las listas se muestran y el campo de clave pasa de «Cargando…» a «Agregar clave API» en unos segundos.
- **Causa raíz:** `ProviderService.getApiKeys` / handler `/providers/:providerId/api-keys` (`src/main/data/api/handlers/providers.ts:54-64`) llama a `decodeProviderApiKeys` sin distinguir Vault no inicializado/bloqueado; `credentialVault.ts:282` lanza el error y `DataApiService` lo registra en consola. Los hooks renderer consultan claves en segundo plano (`src/renderer/hooks/useProvider.ts:268`, `useWebSearch.ts:81`, `WebSearchProviderSetting.tsx:170`, `UrlSchemaInfoPopup.tsx:123`, modales que cargan presets).
- **Evidencia:** `settings-traversal.json` (eventos `local-models`, `ocr`, `general`), logs sintéticos agrupados en `diagnostic-summary.json` (`I18N` y `DataApi`), `probe-core-flows.cjs` (`provider-cherryin`, `model-selector`).
- **Propuesta:** cuando el Vault no esté inicializado o esté bloqueado, devolver metadatos vacíos/estado bloqueado sin lanzar error ni registrar `console.error` (o no consultar hasta `status === 'unlocked'`); añadir prueba con Vault bloqueado/desbloqueado sintético. Reclasificar si al desbloquear apareciera impacto funcional.

#### FT-08 — Restos menores de localización/accidental i18n (aria-label `Close`, «Enviar feedback», «Pi Durable») — **P3**

- **Síntoma/causa:**
  - El botón X del modal **Nuevo Agente** tiene nombre accesible `Close` en inglés porque `packages/ui/src/components/primitives/dialog.tsx:103,222` usa `closeLabel = 'Close'` por defecto y el modal no pasa `closeLabel={t('common.close')}` (el `common.close` español existe: «Cerrar»).
  - En **Acerca de CHATSY STUDIO**, **Agentes (Beta)** y **Asistente de selección de palabras** se muestra «Enviar feedback» / «FAQ & Enviar feedback» mientras el resto de la app usa «comentarios» (`settings.about.feedback.button: "Enviar feedback"` en `es-mx.json:5032`, frente a `settings.about.feedback.title: "Enviar comentarios"`; usado en `AboutSettings.tsx:346`, `LocalAgentDirectory.tsx:1214`, `SelectionAssistantSettings.tsx:126`).
  - El modal Nuevo Agente muestra el término técnico upstream «Pi Durable» en el texto de ayuda (etiqueta i18n `library.config.agent.field.runtime.option.pi_durable`); es un nombre propio de runtime, no marca Cherry, pero puede resultar opaco para el usuario.
- **Evidencia:** `evidence/cdp-functional-040/07-add-agent-modal.png`; salida DOM de `probe-core-flows.cjs` (`addAgent`); `es-mx.json`.
- **Propuesta:** pasar `closeLabel={t('common.close')}` a los diálogos que lo omitan; unificar «Enviar comentarios» en es-MX; decidir si se simplifica el texto de Pi Durable a lenguaje funcional.

#### FT-09 — Advertencias de ciclo de vida en logs main al arranque — **P3**

- **Síntoma:** los logs main de arranque registran dos `warn`: `Service 'CodeBuddyWebUiService' declared as background but depends on whenReady service 'ProcessManager', adjusted to whenReady` y el equivalente para `LocalAgentWebUiService`. No se observó impacto funcional ni mensaje en UI.
- **Causa raíz:** declaración de fase de esos servicios en el registro de ciclo de vida (posiblemente upstream/adaptación v0.4.0).
- **Evidencia:** `portable/chatsy-data/logs/app-error.2026-12-22.log` de la copia aislada; resumen en `diagnostic-summary.json`.
- **Propuesta:** corregir la declaración de fase o asumirla explícitamente para eliminar ruido de arranque; no urgente.

---

## 3. Referencias heredadas de Cherry Studio: evaluación y distinción

| Referencia | ¿Visible al usuario? | Estado / naturaleza | Clasificación |
|---|---|---|---|
| **CherryIN** (proveedor) | Sí, en lista de proveedores y panel de configuración | Preset seleccionable, **apagado por defecto**, sin red al seleccionar; flujo «Autorizar con CherryIN» no probado | **Residuo visible de servicio CherryHQ → FT-03 (P2)** |
| **`skills.cherryin.ai`** en consentimiento de Extensiones | Sí, lista de destinos | Catálogo remoto **desactivado por defecto**; sin red sin consentimiento | **Residuo visible → FT-04 (P2)** |
| **Toggle «Oficiales»** en Notificaciones | Sí (interruptor) | Preferencia `false` por defecto; si se activa, consulta `https://api.cherry-ai.com/api/announcements` | **Servicio CherryHQ activable → FT-05 (P2)** |
| Rutas/recursos internos `cherry-*` (`cherry-media`, `cherry-miniapp`, `cherry-mcp-app`, `cherry-computer`, `cherry-tool-guide`, `CherryConfig` tool, `CHERRY_HOME`) | No como marca visible; sólo rutas, logs o nombres internos | Identificadores internos legítimos heredados de la base Cherry; no implican contacto con servicios CherryHQ | **Legítimo interno; no defecto de identidad visible** |
| Marca visual en shell/onboarding/About/asistentes | Sí | Todo lo revisado muestra **CHATSY STUDIO / CHATSY Assistant / CHATSY Support**; no se observaron logos ni textos Cherry en la interfaz principal ni en About | **Sin residuo visual detectado** |
| «Pi Durable» en modal Nuevo Agente | Sí | Nombre técnico del runtime upstream; no es marca Cherry ni servicio externo | **Observación menor (FT-08 P3)** |

---

## 4. Comprobaciones funcionales realizadas

| Área | Prueba | Resultado |
|---|---|---|
| **Arranque** | Captura CDP temprana en copia aislada durante 12 s (listeners desde antes de que el renderer emitiera consola) | **PASS** — 4 eventos `console` (`info`/`timeEnd`), 0 `console.error`/`warning`, 0 excepciones, 0 `Log.entryAdded`, 0 fallos de red; 1,057 solicitudes locales `file://` (Script/Stylesheet/Image/Document), 0 HTTP/HTTPS |
| **Onboarding** | Pantalla de bienvenida y «Continuar sin configurar» | **PASS** — navega a la app; texto de privacidad correcto (verificado con ampliación; el enlace tiene separación visual) |
| **Configuración** | Recorrido de las **27** secciones por clic real en menú/subespecies | **PASS** — 27/27 encontradas, sin páginas en blanco ni errores de navegación; estados vacíos legítimos en Prompts/Archivo/Tareas; 0 imágenes rotas |
| **Búsqueda y navegación** | Buscar «voz» en Configuración; botón Atrás; cambio Chat/Trabajo/Tareas/Extensiones | **PASS** — resultados correctos, Atrás regresa al home, pestañas principales cambian sin errores |
| **Chat** | Abrir pestaña Chat; escribir texto sintético en el composer; inspeccionar botón Enviar sin modelo; abrir selector de modelo | **PASS** — texto aceptado, Enviar `aria-disabled=true` sin modelo; selector muestra «No hay modelos disponibles / Configurar modelos personalizados» (comportamiento esperado en perfil vacío) |
| **Asistentes** | Abrir «Agregar asistente» en Chat; abrir «Nuevo Agente» en Trabajo; cerrar con Escape | **PASS** funcional — modales abren/cierran; hallazgos de idioma en FT-02/FT-08 |
| **Proveedores** | Abrir Servicio de modelos; inspeccionar CHATSY HOME y seleccionar CherryIN | **PASS** de carga/selección; CHATSY HOME muestra dirección `http://localhost:3000/v1` y «Agregar clave API»; CherryIN residual en FT-03; sin sincronización ni llamadas de red |
| **Modelos locales** | Abrir Modelos Locales | **PASS** visual — lista Kokoro, Embeddings, OCR local y FunASR Nano con botones Descargar (no se descargó nada); error de consola de API keys agrupado en FT-07 |
| **Extensiones** | Abrir Extensiones en perfil limpio | **PASS** — puerta de consentimiento visible, catálogos remotos desactivados por defecto, 0 peticiones externas; hallazgo FT-04 |
| **Tareas programadas** | Abrir página | **PASS** — estados vacíos correctos, sin errores |
| **Consola/excepciones** | `console`, `pageerror`, `requestfailed`, respuestas HTTP ≥400 en todas las ventanas | **PASS** con hallazgos agrupados — 0 excepciones JavaScript (`pageerror`), 0 fallos de red; únicamente errores `console.error` de i18n (FT-01) y DataApi/Vault (FT-07) |

**Advertencias excluidas conscientemente:** `Canvas2D: Multiple readback operations using getImageData are faster with the willReadFrequently attribute set to true` (Chromium, página Interfaz integrada; sin impacto funcional/visual). No se contabilizó como defecto.

**Botones no ejercitados por restricción de alcance/seguridad:** descargas de modelos locales, instalación de herramientas/agentes, sincronización de modelos, autorización CherryIN, envío real de mensajes, acciones destructivas (limpiar/restablecer/eliminar) y actualización. No se detectaron botones inoperantes en los flujos probados.

---

## 5. Evidencia reproducible

### Copia aislada y scripts

- Scripts reutilizables: `docs/chatsy/cdp-tools/`
  - `prepare-isolated-copy.ps1` — extrae el ZIP oficial a carpeta nueva y crea `chatsy-data/config/boot-config.json` UTF-8 sin BOM con `app.remote_debugging.enabled=true` y puerto único.
  - `cdp-client.cjs` — transporte CDP filtrado (`chromium.connectOverCDP(transport)` de Playwright 1.62.1) que ignora el target vacío de `PowerService`; sin él, `connectOverCDP('http://127.0.0.1:9380')` agota timeout.
  - `monitor-startup.cjs` — captura cruda inicial de consola, excepciones, logs y red.
  - `traverse-settings.cjs` — recorrido de 27 páginas + escaneo i18n/Cherry/imágenes + capturas.
  - `probe-core-flows.cjs` — sondas seguras de Chat, asistentes, agentes, proveedor, Extensiones, Tareas.
  - `README.md` — motivación del transporte filtrado, reglas de seguridad, comandos y lectura de resultados.
- Evidencia de la corrida: `docs/chatsy/evidence/cdp-functional-040/`:
  - `01-vault-banner-overlap.png`
  - `02-general-missing-i18n-keys.png`
  - `03-provider-cherryin.png`
  - `04-add-assistant-english-presets.png`
  - `05-extensions-consent-gate.png`
  - `06-notifications-official-toggle.png`
  - `07-add-agent-modal.png`
  - `diagnostic-summary.json` (entorno, conteos de arranque, 27 páginas, grupos de error, rectángulos de solapamiento, interacciones)

Todas las capturas provienen de la copia aislada con perfil sintético vacío; no contienen conversaciones, credenciales ni datos personales.

### Verificación de scripts

Los cuatro scripts Node pasaron `node --check`; `traverse-settings.cjs`, `probe-core-flows.cjs` y `monitor-startup.cjs` se ejecutaron contra la copia aislada (puerto 9380) como prueba de humo desde `docs/chatsy/cdp-tools/`.

### Limitaciones

- Diagnóstico realizado en Windows 11 x64 sobre el artefacto v0.4.0; no cubre Linux/macOS ni componentes nativos de audio/OCR/descarga.
- CDP/Playwright sólo inspecciona renderers; errores del proceso main/utility se revisaron mediante logs (`app*.log`) y no incluyen inspector de Node main.
- No se desbloqueó ni creó un Vault con contraseña sintética; FT-07 se observó con Vault no inicializado. No se accedió a credenciales reales ni se consumieron APIs.
- Algunas acciones potencialmente destructivas, de descarga, instalación, autenticación o facturación no se ejecutaron deliberadamente.

**DICTAMEN FINAL: FUNCTIONAL DIAGNOSTIC READY** — sin modificaciones a código de producción, worktree de MAGNA ni instalación del propietario.
