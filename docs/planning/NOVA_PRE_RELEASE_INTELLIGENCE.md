# MISIÓN 013-A — NOVA PRE-RELEASE INTELLIGENCE

**Proyecto:** CHATSY STUDIO · **Repositorio oficial:** https://github.com/doc-haz/chatsy-studio · **Rama:** `chatsy-development` · **Fecha:** 2026-12-20
**Responsable:** NOVA — Senior Software Architect, Integration Engineer & Security Auditor
**Modo:** investigación y planificación **en solo lectura**. No se modificó ningún archivo existente, no se cambió de rama, no se hicieron commits, no se hizo push ni se publicaron releases. El único archivo creado por esta misión es este informe (`docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md`), sin stage.
**Snapshot:** 2026-12-20, 08:40–08:53 UTC. EXTRA está trabajando en la consolidación **v0.2.2**; su árbol de trabajo cambia durante la inspección y se documenta como WIP ajeno, nunca como estado consolidado.

> Aviso: este documento distingue expresamente **lo verificado** de lo **parcial**, **experimental** y **pendiente**. Ninguna funcionalidad futura se presenta como existente. No contiene credenciales, secretos ni datos privados.

## 0. Veredicto final

**APPROVED WITH CONDITIONS.**

La investigación y la planificación están completas y sustentadas en evidencia del repositorio (HEAD `b4118a2475` + documentación y código existentes). Condiciones antes de cualquier modificación del repositorio:

1. **Autorización expresa del propietario** para cualquier cambio de archivos, rama, commit o publicación (esta misión solo entrega información).
2. **No interferir con EXTRA:** la consolidación v0.2.2 (WIP) debe cerrarse, validarse y commitearse antes de integrar cambios de docs/CI/CD.
3. Cerrar o planificar explícitamente los bloqueadores de v1.0.0: firma Authenticode (A-02), revisión legal (N-07), validación Linux x64 real (C-01), validación en vivo de proveedores, VM/segunda PC, USB físicos y definición de Native Updater / Profile Manager / Native Artifacts.
4. Ejecutar la reescritura documental (README EN + README.es, FEATURES, ROADMAP, QUICKSTART, LICENSES, CONTRIBUTING propio) y el CI/CD propuesto **solo después** de la autorización, en commits separados y revisables.

## 0.1 Verificación obligatoria del repositorio

| Comprobación | Resultado verificado |
|---|---|
| Remoto `origin` | `https://github.com/doc-haz/chatsy-studio.git` (fetch y push) — **coincide con la URL oficial autorizada** |
| Remoto adicional | `upstream` = `https://github.com/CherryHQ/cherry-studio.git` (referencia upstream, Cherry Studio 2.2.8) |
| Rama activa | `chatsy-development` (existen además `main` local y `origin/main`; no se cambió de rama) |
| HEAD actual | `b4118a247589292cdb877f6e6f8aad2a1fc76ce2` — `fix(chatsy): identify CHATSY STUDIO in OpenRouter attribution` (2026-12-20T01:36:58-06:00) |
| Versión en `package.json` (HEAD) | `0.2.1` (la versión `0.2.2` existe solo como WIP sin commit de EXTRA) |
| Árbol de trabajo | **WIP de EXTRA (v0.2.2):** 14 archivos modificados al inicio de la inspección y 21 al cierre (08:52 UTC), más `docs/chatsy/RELEASE_V022.md` nuevo. Incluye `package.json`, `src/shared/utils/constants.ts`, `electron-builder.yml`, `CHANGELOG.md`, `README.md`, `SECURITY.md`, `PRIVACY.md`, `THIRD_PARTY_NOTICES.md`, docs/chatsy y `release-history.json`. **No fue tocado ni evaluado como estado consolidado.** |
| Tags | `chatsy-baseline-20261217` y tags heredados (`v2.2.8`, `v2.2.7`, …). No existen tags ni releases públicos de CHATSY `v0.2.x`. |
| Entorno | Windows 11 x64; Node 26.15.0 (`.node-version`), pnpm 12.6.0 (documentado en el repo). En esta misión no se ejecutaron builds ni suites; solo lectura, `git` y `node scripts/chatsy/check-providers.mjs` (sin red ni credenciales). |

**Commits recientes relevantes (cronología descendente):**

| Commit | Mensaje | Nota |
|---|---|---|
| `b4118a2475` | fix(chatsy): identify CHATSY STUDIO in OpenRouter attribution | HEAD; cierre de hotfix v0.2.2 (parte de los 3 hotfixes consolidados) |
| `7276deed38` | fix(chatsy): detect model capabilities from provider metadata | v0.2.2 |
| `7b4f29c98f` | fix(chatsy): default SiliconFlow to global endpoint and keep CN regional | v0.2.2 |
| `2c137360f4` | feat(chatsy): v0.2.1 ALWAYS PORTABLE audit fixes and Unicode integrity | v0.2.1 |
| `9a3021e5d7` | docs(chatsy): record MISSION 009 integration commit and final verdicts | M009 |
| `72a8a6772a` | feat(chatsy): integrate Command Code GOAT session hotfix and v0.2.1 audit corrections | M009 |
| `d357f507db` | feat(chatsy): v0.2.0 ALWAYS PORTABLE portable distribution and credential vault | v0.2.0 |
| `4bb6abd5bd` | docs(audit): add independent EXTRA audit of CHATSY STUDIO v0.1.2 | auditoría v0.1.2 |

**Trabajo WIP de EXTRA observado (no consolidado):** bump a `0.2.2` en `package.json`, `CHATSY_VERSION` y notas en `electron-builder.yml`/`release-history.json`; actualización de `CHATSY_STUDIO_BUILD_PROGRESS.md` (MISIÓN 012 con marcadores `@@ZIP_SIZE@@`, `@@SHA256@@`, etc. aún sin resolver), `RELEASE_V022.md` y documentación de identidad/seguridad/portabilidad. Leído en solo lectura para contexto; no es base de los juicios de este informe.

---

# FASE 1 — AUDITORÍA DEL PRODUCTO

## 1.1 Metodología y taxonomía

Fuentes: código fuente (solo lectura), `package.json`/`electron-builder.yml`, documentación del repo (`docs/chatsy`, `docs/dev`, `.github`), script oficial `scripts/chatsy/check-providers.mjs` y verificación de git. No se usaron credenciales ni red externa.

| Estado | Significado en este informe |
|---|---|
| **Verificado** | Implementación presente en HEAD, con pruebas y/o evidencia documentada en el repositorio. No implica validación en vivo con credenciales o hardware externo. |
| **Parcial** | Implementado con límites conocidos, dependencia de runtime no incluido o cobertura incompleta de plataformas. |
| **Experimental** | Presente en código pero en evolución, con piezas upstream abiertas o con controles/validación pendientes. |
| **Pendiente** | No existe o solo hay documento de viabilidad/plan. |

## 1.2 Matriz de funcionalidades

| # | Funcionalidad | Estado | Evidencia principal | Límites / notas |
|---|---|---|---|---|
| 1 | Núcleo de chat multi-modelo (streaming, herramientas, razonamiento, contexto, adjuntos) | **Verificado** | `src/main/ai/` (provider, streamManager, runtime aiSdk, contextBuild, tools), suites en `src/main/**/__tests__`; hotfix de sesión Command Code (v0.2.1) | Validación real con proveedores del propietario: pendiente |
| 2 | Proveedores de IA (registro + personalizados) | **Verificado** | `pnpm chatsy:providers:check` OK: **71 proveedores**, **44 OpenAI-compatible**; endpoints OpenAI Chat Completions/Responses, Anthropic Messages, Google Generate Content e imagen; ACP locales Command Code y OpenCode | Command Code: 0 modelos empaquetados (API/manual); OpenCode: 67; validación en vivo pendiente |
| 3 | Modelos remotos | **Verificado** | Capa de proveedores y modelos oficiales; hotfix v0.2.2 de capacidades/modalidades desde metadatos oficiales | La calidad/rendimiento real depende del proveedor y credenciales del propietario |
| 4 | Modelos locales e inferencia local | **Parcial** | Proveedores locales: Ollama, LM Studio, OpenVINO Model Server (`ovms`), oMLX, Rapid-MLX, GPUStack; `src/main/ai/localModel/` (acquisition, catalog, installation, runtime; capacidades ASR, embeddings, OCR, TTS con `onnxruntime-node`, `@huggingface/transformers`, `sherpa-onnx-node`, `tesseract.js`); sqlite-vec/sqlite-vec-windows; llama.cpp vía endpoint compatible | Binarios ONNX/sherpa se descargan al primer uso (no empaquetados); sin validación local real en esta misión |
| 5 | Sistema de asistentes | **Verificado** | Entidad `Assistant` y esquemas (`AssistantSchema`, `ImportAssistantSchema`), catálogo de recursos, import/export JSON (`assistantTransfer.ts`, endpoint `/assistants:import`), tres integrados: **CHATSY Assistant, CHATSY Doctor, CHATSY Support** (`resources/builtin-agents/`), perfil personal y avatar | Modelo por defecto se asigna tras importar; KB/MCP se asignan aparte |
| 6 | Agent Skills | **Verificado** | `src/main/ai/skills/SkillService.ts` (SKILL.md, instalar/activar/exportar, plugin-backed), scripts `skills:check`/`skills:sync`; 6 integradas en `resources/skills/` (cherry-browser, cherry-computer, cherry-tool-guide, find-skills, office-transform, skill-creator) y 11 `code-mate-*` en `resources/code-cli-skills/`; marketplace con catálogo remoto sujeto a consentimiento | Catálogos remotos desactivados por defecto |
| 7 | Servidores MCP | **Verificado** | `src/main/ai/mcp/` (runtime, conexiones client/external/in-process, OAuth, catálogo, paquetes, tareas, MCP Apps, discovery local), transports `inMemory`, `url`, `stdio`; 22 módulos en `servers/` (memoria, fetch, braveSearch, python, sequentialthinking, knowledge tools, document tools, automations, skills, etc.) | Seguridad depende de permisos/aprobaciones; riegos documentados en SECURITY |
| 8 | RAG y bases de conocimiento | **Verificado (código) / pendiente de validación semántica** | `src/main/features/knowledge/` (README): ingesta de archivos/directorios/URLs/notas, lectores PDF/DOCX/EPUB/Markdown, chunk+embed+rerank, `index.sqlite` por base con `sqlite-vec` + BM25 híbrido, herramientas `kb_search/kb_read/kb_tree/kb_manage`; embeddings locales con `localEmbeddingProvider`/`EmbeddingInferenceService` | No se ejecutaron embeddings/consultas en esta misión; proveedor de embeddings configurable por el usuario |
| 9 | Automatización | **Verificado (código)** | `SchedulerService`, `JobScheduleService`, `ScheduledTasksPage` + documentación `docs/dev/references/job-and-scheduler/scheduled-tasks-page.md`, `automationRepl` (tools/servers), `AutomationKernel`/`AutomationReplService`, handler `mcpAutomations`, `ComputerAutomationSession` | Tareas programadas requieren agentes locales habilitados y app en ejecución; permisos restringidos por tipo de agente |
| 10 | Navegador integrado | **Parcial / en evolución** | `src/main/features/browser/` (BrowserSessionService, BrowserPageController, AgentBrowserController, browserUse, historial/importación de datos de navegador), `browserTools.ts`, `localAgentBrowserBridge.ts`, skills cherry-browser; preferencias `app.browser.agent_control.enabled`, `auto_open_panel`, `open_links_in_browser` (defaults `true`) | `docs/dev/references/ai/browser-use-design.md` muestra fases upstream abiertas/no fusionadas (WebMCP, etc.); sin validación CHATSY en vivo |
| 11 | Computer Use | **Experimental / parcial** | `ComputerUseService`, `ComputerUseApproval`, `ComputerAutomationSession`, IPC `computerUse`, preferencias `app.computer_use.agent_control.enabled`/`global_input`/`approved_apps`, skill cherry-computer | Requiere aprobación y apps aprobadas; sensible; sin validación en vivo documentada |
| 12 | Generación y manejo de documentos | **Parcial** | Skill `office-transform` (deriva xlsx/docx/pdf/pptx sin modificar el origen), `cherryDocumentTools` (anydoc → Markdown, extracción PDF), `cherryReportArtifacts` (Outputs del agente), exportación de conversaciones a Markdown (validada en vivo v0.2.1), generación de imágenes (paintings) y traducción | No existe un editor/exportador nativo completo de documentos tipo suite ofimática |
| 13 | Branding | **Verificado** | `resources/chatsy-branding/` (maestro + generador reproducible + manifiesto de hashes), `pnpm chatsy:branding:check` (46 recursos generados / 19 destinos en la última validación) | Capturas promocionales propias CHATSY: pendientes (ver Fase 2) |
| 14 | Portabilidad ALWAYS PORTABLE | **Verificado** | v0.2.0/v0.2.1: ZIP portable, datos en `chatsy-data/`, sin Registro/administrador/auto-updates, vault cifrado; evidencia viva v0.2.1: 115/115 aserciones y 3 arranques | Pendientes: A-02 firma, VM/otra PC, USB físicos, C-01 Linux, N-07 legal, validación en vivo de proveedores |
| 15 | Almacén de credenciales (vault) | **Verificado** | AES-256-GCM + scrypt (N=32768,r=8,p=1), bloqueo manual, migración no destructiva, respaldos cifrados con contraseña propia, límites KDF 64 MiB | No cifra conversaciones, adjuntos, notas, KB ni SQLite completa (documentado) |
| 16 | Gateway API / acceso remoto / protocolo remoto | **Verificado** | `src/main/features/apiGateway` (HTTP + Pi Durable), `packages/remote-protocol` y `remote-transport`, conexiones de dispositivo; auditorías v0.2.x | Riesgos residuales: CORS del gateway, broadcast de deep links, secretos cliente en renderer (A-06/B-01/B-02) |
| 17 | Traducción, imágenes, notas, mini apps, voz local | **Verificado (heredado de upstream)** | Módulos y recursos presentes (`resources/data/painting-templates`, `miniApp`, `notes`/conocimiento, `voice`, `localModel` ASR/TTS) | Su validación en vivo depende de proveedores/modelos configurados |
| 18 | Cherry Flash | **Pendiente** | `docs/chatsy/CHERRY_FLASH_FEASIBILITY.md`: «TÉCNICAMENTE VIABLE, AUTORIZACIÓN PENDIENTE» | No integrado; no ofrecerlo como disponible |
| 19 | Actualizador nativo / automático | **Pendiente / deshabilitado** | `CHATSY_APP_UPDATES_ENABLED = false`; `AppUpdaterService` condicionado por bandera, `app.isPackaged` y `isPortable()`; `publish: []` en electron-builder; `RELEASE_HISTORY_URL = https://updates.chatsy.invalid/release-history.json` (placeholder); `dev-app-update.yml` apunta a `127.0.0.1:3378` | No hay feed, firma ni canal activo; el procedimiento oficial es actualización manual portable verificada |
| 20 | Perfiles de usuario — gestión multi-perfil (Profile Manager) | **Pendiente** | Existentes como primitivas: `ProfileService` (avatar/perfil personal), `PersonalProfileFields`, `UserProfileEditor`, `CS_DEV_PROFILE_ROOT` (perfil dev), layout `chatsy-data/profile`, `userDataRelocation` (reubicación de carpeta; deshabilitada en portable) | No existe un gestor de perfiles múltiples (crear/cambiar/exportar/importar) |
| 21 | Linux x64 (soporte real) | **Parcial / pendiente de validación** | `electron-builder.yml` define targets Linux AppImage/deb/rpm; `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md` (estado: PENDIENTE DE EJECUCIÓN REAL); `docs/dev/contrib/linux-packaging.md`; dependencias nativas Linux en el lockfile | No hay artefactos Linux ni evidencia de ejecución; TAR.GZ no está configurado hoy |
| 22 | CI/CD y release CHATSY en GitHub | **Pendiente** | `.github/workflows/` contiene 23 workflows heredados de upstream (secrets de CherryHQ, Tencent Cloud, Sentry, `CHERRY_CERT_*`, runner self-hosted `windows-signing`); `ci.yml` no dispara en `chatsy-development`; CODEOWNERS/plantillas con referencias upstream | No existe pipeline CHATSY; plan propuesto en Fase 4 |
| 23 | macOS | **Fuera de alcance CHATSY** | `electron-builder.yml` conserva targets dmg/zip de upstream (`notarize: false`); documentación CHATSY prioriza Windows x64 y Linux x64 | No presentar como soportado |
| 24 | Mobile | **Fuera de este repositorio** | Recursos Android generados en `resources/chatsy-branding/generated/android/`; `docs/chatsy/IDENTITY.md`: integración Mobile queda para misión aparte | No presentar como parte de CHATSY STUDIO desktop |

## 1.3 Detalle de proveedores y modelos

- **Registro de proveedores (HEAD):** 71 proveedores; 44 con endpoints OpenAI-compatible. Salida de `node scripts/chatsy/check-providers.mjs`: OK, sin credenciales ni red.
- **Proveedores presentes verificados:** `openai`, `anthropic`, `gemini`, `deepseek`, `openrouter`, `commandcode`, `opencode`, `silicon`, `silicon-cn`, `cherryin`, `aws-bedrock`, `zhipu`, entre otros del registro.
- **Proveedores locales verificados en el registro:** `ollama` (Ollama), `lmstudio` (LM Studio), `ovms` (OpenVINO Model Server), `omlx` (oMLX), `rapid-mlx` (Rapid-MLX), `gpustack` (GPUStack). `llama.cpp` se usa como endpoint OpenAI-compatible/servidor local, no como id del registro.
- **CHATSY HOME:** no está en `providers.json`; se siembra como proveedor personalizado OpenAI-compatible (`http://localhost:3000/v1` editable) desde `ChatsyHomeProviderSeeder`. CHATSY HOME es un servicio externo no incluido en este repositorio.
- **Proveedores deshabilitados/opcionales:** `cherryai` y `cherryai-subscription` fallan cerrados (deshabilitados en CHATSY desde v0.1.2); `cherryin` queda opcional si el usuario lo configura.
- **Agentes ACP locales:** presets `command-code` (ACP; `COMMAND_CODE_API_KEY`) y OpenCode (`@cherrystudio/agent-runtime-opencode-acp`; `opencode` CLI).
- **Modelos empaquetados:** OpenCode 67 modelos; Command Code 0 (se obtienen de la API oficial `/models` o se añaden manualmente).
- **Validación en vivo pendiente (no declarada como hecha):** SiliconFlow generación de imágenes, identidad OpenRouter, Command Code GOAT (ventana 2026-12-23 00:00 UTC para `CommandCode-Session-Id`), OpenCode Go, CHATSY HOME y proveedores personalizados del propietario.

## 1.4 Portabilidad (resumen del estado real)

- v0.2.0 introdujo la arquitectura **ALWAYS PORTABLE** (ZIP Windows x64 autocontenido; datos en `chatsy-data/{profile,home,config,credentials,logs,temp,backups,crashDumps}`; binarios en sitio; sin NSIS/SFX/Registro/administrador; sin auto-updates).
- v0.2.1 conservó la arquitectura e integró HOTFIX-001 (Command Code), correcciones F-01/F-02/F-07/F-08, mejoras F-03/F-04, UNICODE-001, SiliconFlow, capacidades de modelo y atribución OpenRouter (los tres últimos consolidados en v0.2.2 WIP).
- Validación real v0.2.1 (documentada en `docs/chatsy/RELEASE_CANDIDATE_V021.md` y `PORTABLE_VALIDATION.md`): 3 arranques del ZIP extraído en ruta con espacios y `Ñ`, perfil aislado, 115/115 aserciones, sin hosts externos; vault, consentimiento, migración, reapertura y Unicode verificados. No re-ejecutada en esta misión.
- Pendientes preservados: **A-02** firma Authenticode (`NotSigned`), segunda PC/VM limpia, USB físicos CHATSY PRIME/LAB, **C-01** Linux x64 real, **N-07** revisión legal, **A-06/B-01/B-02** (riesgos residuales), Norton en entorno limpio, validación en vivo de proveedores y distribución pública.
---

# FASE 2 — BRANDING Y PRESENTACIÓN

## 2.1 Inventario de recursos oficiales existentes

**Fuente de verdad oficial:** `resources/chatsy-branding/master/chatsy-studio-icon-master.png` — PNG 1254×1254 con transparencia, 2,410,488 bytes, SHA-256 `877ec743c3a86a0d8bde4b46ffbb48d8e38625ccad77bc5a67345a68a71fc265`. Regla del repo: **no se modifica ni rediseña**; cualquier cambio requiere autorización del propietario. Debe conservarse la C estilizada, el núcleo central de IA, la paleta azul eléctrico/cian/violeta y el fondo oscuro tecnológico.

**Generación y verificación:** `scripts/chatsy/generate-branding-assets.mjs` (sharp, sin dependencias nuevas); `pnpm chatsy:branding:generate` regenera `generated/` desde la maestra; `pnpm chatsy:branding:check` valida sin escribir (detecta recursos heredados de Cherry y restauraciones accidentales desde upstream). `resources/chatsy-branding/generated/manifest.json` registra tamaño, SHA-256 y destinos de cada salida; fondo del icono: RGB (5, 12, 63).

| Recurso | Ubicación | Formato / detalle | Estado |
|---|---|---|---|
| Logotipo maestro | `resources/chatsy-branding/master/chatsy-studio-icon-master.png` | PNG 1254×1254, 2,410,488 B | **Oficial aprobado** |
| Iconos PNG escritorio | `resources/chatsy-branding/generated/png/icon-{16,24,32,48,64,128,256,512,1024}.png` | 9 tamaños (1,034 B a 1,848,151 B) | Generado reproducible |
| ICO multirresolución | `resources/chatsy-branding/generated/ico/chatsy-studio.ico` | 196,730 B | Generado reproducible |
| ICNS | `resources/chatsy-branding/generated/icns/chatsy-studio.icns` | 3,153,746 B | Generado (macOS fuera de alcance CHATSY) |
| Web / PWA | `resources/chatsy-branding/generated/web/` | `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `site.webmanifest` | Generado reproducible |
| Android | `resources/chatsy-branding/generated/android/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/` | `ic_launcher*.png` + `mipmap-anydpi-v26/ic_launcher[_round].xml` | Generado; integración Mobile en misión aparte |
| Bandeja (tray) | `resources/chatsy-branding/generated/tray/` | `tray-icon.png`, `tray-icon-monochrome-dark.png`, `tray-icon-monochrome-light.png` | Generado reproducible |
| Copias de build (electron-builder) | `build/icon.ico`, `build/icon.icns`, `build/icon.png`, `build/logo.png`, `build/icons/{16..1024}.png`, `build/tray_icon*.png` | Copias de los recursos generados | Sincronizado por el generador |
| Destinos en la app | `src/renderer/assets/images/logo.png`, `src/renderer/assets/images/favicon.ico`, `src/renderer/windows/databaseUpgrade/chatsy-mark.png` | Consumidos por ventanas, bandeja y pantalla de carga | Verificado por `branding:check` |
| Fondo DMG (macOS) | `build/dmg-background.svg` / `.png` / `@2x.png` | Fondo genérico claro con flecha; sin marca CHATSY específica | Heredado del config macOS; no es recurso oficial CHATSY |
| Capturas de pantalla CHATSY | — | **No existen** capturas oficiales CHATSY en el repositorio | **Pendiente** (propietario) |
| Imágenes promocionales / social preview | — | **No existen** banners ni imagen social CHATSY | **Pendiente** |
| Recursos heredados upstream (no identidad CHATSY) | `.github/images/readme/*.webp` (5 imágenes `*-light-en`), `.github/images/agent-prompt-suggestions.png`, `.github/pr-assets/diagnostic-status/*.png` (7), `docs/website/content/**` (1,184 archivos de la documentación web de Cherry Studio), `resources/data/images/**` (plantillas de pintura), `build/nsis-installer.nsh` (legacy NSIS no usado en 0.2.x) | UI en inglés / docs y assets de Cherry Studio | **No usar como identidad o capturas CHATSY** |

## 2.2 Propuesta de identidad visual coherente para GitHub

Reglas: no inventar logotipos, no reinterpretar la maestra, no usar captures de Cherry Studio como si fueran CHATSY. Solo derivados oficiales de `resources/chatsy-branding/generated/`.

1. **Avatar / social preview del repositorio:** usar `generated/png/icon-1024.png` (derivado directo de la maestra, cuadrado, fondo oscuro ya provisto). Social preview 1280×640: composición sobria del icono oficial sobre el fondo RGB (5,12,63) con el nombre `CHATSY STUDIO`; sin nuevos símbolos.
2. **Cabecera del README:** icono oficial `icon-256.png` centrado, nombre `CHATSY STUDIO`, tagline bilingüe breve y aviso de estado honesto («Pre-release / internal candidate — Windows x64 portable, unsigned»). Selector de idioma `English | Español`.
3. **Carpeta nueva propuesta `docs/assets/`** (a crear solo con autorización): copia versionada de `icon-256.png` (desde el generador, no editada) y `docs/assets/screenshots/` con capturas nuevas capturadas de una build CHATSY STUDIO v0.2.2+ en perfil de prueba. **No reutilizar** `.github/images/readme/*.webp` ni capturas del sitio de Cherry.
4. **Paleta:** fondo oscuro del manifiesto `#050C3F` (r=5,g=12,b=63) y acentos azul/cian/violeta tomados del icono oficial. No recolorear el logotipo.
5. **Badges permitidos (solo verificables):** licencia `AGPL-3.0-or-later`, estado `pre-release`/`internal candidate`, plataforma `Windows x64` y `Linux x64 — pending validation`, versión actual del `package.json`. **No** añadir badges de CI/tests hasta que existan workflows propios; **no** usar badges ni enlaces de CherryHQ/CherryAI.
6. **Tono:** presentar solo lo verificado; mantener las advertencias de artefactos sin firma Authenticode, Norton `IDP.HELU.PSD11` documentado (sin pedir desactivar antivirus) y «no es release pública».
7. **Elementos pendientes de captura/aprobación del propietario:** capturas oficiales de la UI (chat, proveedores, knowledge, skills, vault/portable), banners promocionales y social preview final.

---

# FASE 3 — GITHUB

## 3.1 Estado actual de la documentación y plantillas de GitHub

| Archivo / carpeta | Estado en HEAD (y WIP observado) | Hallazgo |
|---|---|---|
| `README.md` | Existe; **en español** (6,714 B en HEAD v0.2.1; EXTRA lo está actualizando en WIP a v0.2.2) | No hay `README.es.md` ni versión en inglés en raíz |
| `README.es.md` | **No existe** | Pendiente (propuesta abajo) |
| `FEATURES.md` | **No existe** | Pendiente; hay inventarios parciales en `docs/chatsy/*` |
| `ROADMAP.md` | **No existe** | Pendiente (la matriz v1.0.0 de este informe sirve de base) |
| `CHANGELOG.md` | Existe (49,026 B en HEAD; español; v0.1.0→v0.2.1; WIP añade 0.2.2) | Sin versión EN del changelog raíz; `release-history.json`/notas de electron-builder sí tienen EN + zh-CN |
| `SECURITY.md` (raíz) | Existe en español (HEAD v0.2.1; WIP v0.2.2); detalle técnico en `docs/chatsy/SECURITY.md`; reporte privado vía GitHub Security Advisories | Correcto como base; requiere versión EN para audiencia GitHub |
| `PRIVACY.md` | Existe (español; 7,108 B HEAD; WIP v0.2.2) | Útil mantener; valorar resumen EN |
| `CONTRIBUTING.md` / `CONTRIBUTING.zh.md` | **Heredados de Cherry Studio** (inglés; enlaces a `CherryHQ/cherry-studio` labels, proceso de organización Cherry, DCO) | **No adaptados a CHATSY** |
| `CODE_OF_CONDUCT.md` | Existe (1,860 B; sin menciones Cherry) | Revisar contacto/owner |
| `LICENSE` | AGPL-3.0-or-later (34,523 B) | Correcto |
| `THIRD_PARTY_NOTICES.md` | Existe (2,004 B HEAD; WIP v0.2.2 en inglés) | Correcto; falta un `LICENSES.md` que lo integre con `LICENSE.electron.txt`, `LICENSES.chromium.html`, `resources/licenses/ui`, etc. |
| `QUICKSTART.md` | **No existe** | Pendiente |
| `LICENSES.md` | **No existe** | Pendiente |
| `.github/ISSUE_TEMPLATE/*` (4) y `pull_request_template.md` | Heredados de upstream; incluyen URLs de CherryAI (p. ej. FAQ `cherryai.com`) y textos de Cherry | Adaptar a CHATSY (sin CherryAI/CherryHQ como soporte) |
| `.github/CODEOWNERS` | `@kangfenmao` y `@DeJeune` (usuarios upstream) para `/src/main/core/` y `/migrations/` | Debe reflejar el propietario/equipo CHATSY |
| `.github/dependabot.yml` | Solo `github-actions` mensual (límite 3 PR) | Valorar añadir ecosistema npm/pnpm |
| `docs/chatsy/` | 28+ documentos de bitácora, auditorías, validación, seguridad e identidad (español) | Fuente interna sólida; no orientada a usuario final |
| `docs/dev/` | 182 archivos upstream (referencias y contribución) con governance (`description`/`sources`, pairing EN/ZH) | Útil para desarrollo; conservar governance |
| `docs/website/` | 1,184 archivos de la documentación web **de Cherry Studio** (README declara sincronización con `CherryHQ/cherry-studio-website`; `website-docs:sync` en `.github/workflows`) | **No es documentación CHATSY**; riesgo de identidad/confusión si se publica; debe marcarse/archivarse o adaptarse |
| `docs/planning/` | **No existía**; creado por este informe | Sin frontmatter requerido (governance solo aplica a `docs/dev/{references,contrib,i18n}`); sin enlaces Markdown a rutas inexistentes |
| Governance docs | `pnpm docs:check` revisa enlaces en `docs/` y `src/`, estructura/frontmatter de `docs/dev/...`, pairing y terminología | Cualquier archivo nuevo en `docs/` debe evitar enlaces roto/internos inválidos |
| GitHub Releases / tags CHATSY | No existen releases publicadas; tags locales: `chatsy-baseline-20261217` + heredados `v2.2.x` | Pendiente estructura de releases (propuesta abajo) |

## 3.2 Estructura documental propuesta para GitHub (sujeta a autorización)

| Archivo propuesto | Idioma | Propósito y contenido mínimo |
|---|---|---|
| `README.md` | **Inglés** (principal) | Fachada del proyecto: estado real, propuesta de valor (local-first, ALWAYS PORTABLE, provider-agnostic, privacy-first), distribución y verificación de hashes, quickstart, resumen de capacidades (enlazando a `FEATURES.md`), mapa de documentación, desarrollo, seguridad/privacidad, licencia y atribución upstream. Incluye el logo oficial generado (no la maestra en tamaño completo). |
| `README.es.md` | **Español (México)** | Espejo íntegro del README inglés; el contenido español actual de HEAD sirve como insumo. |
| `FEATURES.md` | Inglés (valorar resumen ES enlazado) | Matriz de funcionalidades por estado (**Verificado / Parcial / Experimental / Pendiente**) con versión y fecha de corte, basada en la §1.2 de este informe. No presentar lo futuro como existente. |
| `ROADMAP.md` | Inglés | Hitos con estado: `0.2.2` (en consolidación), `0.3.0` (candidatos: Native Updater/Profile Manager/Linux/artefactos nativos), `1.0.0` (estable) con criterios de salida enlazados a la matriz de aceptación. Etiquetar explícitamente como plan. |
| `CHANGELOG.md` | Inglés (valorar sección ES) | Mantener historial existente sin reescribirlo; añadir encabezado/resumen EN por versión o espejo español en `docs/chatsy/`. Formato Keep a Changelog + SemVer. |
| `SECURITY.md` | Inglés (espejo ES opcional) | Política: versiones soportadas (tabla), reporte privado vía GitHub Security Advisories (`https://github.com/doc-haz/chatsy-studio/security/advisories/new`), sin SLA mientras sea candidato interno, alcance del vault (qué cifra y qué no), sin telemetría, advertencia de artefactos sin firma y Norton. Enlazar el detalle en `docs/chatsy/SECURITY.md`. |
| `CONTRIBUTING.md` | Inglés (espejo ES opcional) | Reescritura completa para CHATSY: eliminar enlaces/labels de CherryHQ; modelo de ramas (`chatsy-development` → `main`), entorno (Node 26.15.0, pnpm 12.6.0), checks obligatorios de este repo, pruebas, DCO (`Signed-off-by`), governance documental, reporte de seguridad, y política de no incluir credenciales/datos privados. |
| `QUICKSTART.md` | Inglés (+ ES opcional) | Windows portable paso a paso (verificar SHA-256/SHA-512, extraer en carpeta local escribible/USB, ejecutar, `chatsy-data/`, actualización segura conservando datos, vault/contraseña, desinstalación = borrar carpeta, Norton) y sección Linux marcada como **pendiente de validación** (instalación prevista AppImage/TAR.GZ/deb/rpm; requisitos FUSE, X11/Wayland). |
| `LICENSES.md` | Inglés | Mapa de licencias: CHATSY STUDIO AGPL-3.0-or-later (`LICENSE`), upstream Cherry Studio 2.2.8 (AGPL, no afiliación), `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`, `LICENSES.chromium.html`, `resources/licenses/ui`, avisos de binarios/voice/migrations/provider-registry; cómo consultar los textos completos dentro del paquete. No sustituye la revisión legal N-07. |
| `PRIVACY.md` | Español actual + resumen EN enlazado | Mantener; publicar en inglés o con resumen EN en README. |
| `docs/README.md` | Inglés/ES | Índice de documentación: `docs/planning/`, `docs/chatsy/`, `docs/dev/`, `docs/assets/` (propuesto); retirar/señalar `docs/website/` como contenido upstream. |
| `docs/planning/` | Español | Planificación e inteligencia pre-release (este informe y futuros). |
| `docs/assets/` | — | Recursos gráficos oficiales derivados (icono) y capturas nuevas CHATSY (pendiente de captura). |

**Cambios accesorios recomendados:** reemplazar propiedad de `CODEOWNERS` por la cuenta del propietario/equipo CHATSY; adaptar `ISSUE_TEMPLATE` y `pull_request_template` (sin URLs de CherryAI; incluir versión, hash del artefacto, plataforma, pasos, log sanitizado); ampliar `dependabot.yml` a npm/pnpm si se desea; documentar en `docs/website/README.md` o retirar la sincronización con CherryHQ para evitar publicar documentación de Cherry bajo marca CHATSY.

## 3.3 Propuesta de organización de GitHub Releases

- **Tag y título:** `vX.Y.Z` (v1.0.0 al llegar a estable) y título `CHATSY STUDIO vX.Y.Z — <hito>`; los candidatos internos (p. ej. v0.2.2) se marcan **Draft / Pre-release** hasta la aprobación del propietario.
- **Activos por release (Windows x64):** `CHATSY-STUDIO-<ver>-win-x64-portable.zip`; `SHA256SUMS-<ver>.txt`; `SHA512SUMS-<ver>.txt` (el ZIP ya incluye `SHA256SUMS.txt` interno + licencias + docs portable). Cuando se autorice, añadir: `sbom-<ver>.json` (CycloneDX) y firmas de checksums (GPG/minisign) o Authenticode según se decida.
- **Activos Linux x64 (cuando C-01 esté validado):** `CHATSY-STUDIO-<ver>-x86_64.AppImage`, `CHATSY-STUDIO-<ver>-x86_64.tar.gz` (nuevo target propuesto), opcional `*.deb` / `*.rpm`; checksums SHA-256/SHA-512 y verificación de metadatos `.desktop` (`Name=CHATSY STUDIO`, `StartupWMClass=chatsy-studio`, `x-scheme-handler/chatsy`).
- **Notas de release:** cuerpo generado desde `electron-builder.yml` `releaseInfo` (EN + zh-CN) + resumen en español; sección fija «Known limitations / Nota de integridad»: artefactos sin firma mientras A-02 siga abierto, hashes para verificar, Norton documentado, «candidate — no es release pública» mientras aplique, y lista de validaciones pendientes.
- **Política:** release estable solo tras cumplir la matriz v1.0.0; publicación manual con aprobación del propietario (nunca automática por push); conservar hashes de versiones anteriores sin sobrescribirlos; versiones históricas no se reescriben.

## 3.4 Documentación propuesta para Windows y Linux

- **Windows (documento de usuario, propuesto `docs/user/windows-portable.md` + `QUICKSTART.md`):** requisitos (Windows 10/11 x64; carpeta local escribible/USB; >64 MiB libres); verificación `Get-FileHash -Algorithm SHA256/SHA512`; extracción completa; ejecución de `CHATSY STUDIO.exe`; datos en `chatsy-data/`; actualización segura (cerrar, verificar hashes del nuevo ZIP, extraer en carpeta nueva y conservar/mover `chatsy-data/`, nunca borrar datos); respaldo/restauración del vault; qué cifra el vault y qué no; cómo desinstalar (borrar carpeta; no hay Registro); advertencia Norton `IDP.HELU.PSD11` (no desactivar antivirus; detenerse y reportar); notas de firma `NotSigned`. Ya existe base sólida en `docs/chatsy/portable/{LEEME.txt,README-PORTABLE.txt}`, `PORTABLE_UPDATE_GUIDE.md`, `CREDENTIAL_VAULT.md`.
- **Linux (propuesto `docs/user/linux.md`, condicionado a C-01):** paquetes objetivo AppImage/TAR.GZ/deb/rpm (estado: pendientes de construir y validar); requisitos del entorno (FUSE2 para AppImage, `xdg-utils`, X11 y Wayland; validación GPU AMD/NVIDIA); verificación SHA-256 con `sha256sum -c`; dónde guarda datos la edición no portable (`~/.config/ChatsyStudio`; ruta documentada en `IDENTITY.md`); protocolo `chatsy://`; procedimiento de validación completo ya redactado en `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md` (no declararlo soportado hasta cerrar C-01). La validación Linux ya contempla X11 y Wayland, gateway/acceso remoto y anfitrión de agentes.
- **macOS:** fuera del alcance de CHATSY STUDIO (el config heredado existe, pero debe documentarse explícitamente como no soportado hasta decisión del propietario).

---

# FASE 4 — DISTRIBUCIÓN

## 4.1 Estado actual verificado

| Elemento | Estado en HEAD + WIP observado | Brecha / riesgo |
|---|---|---|
| **GitHub Actions** | 23 workflows heredados de upstream (`ci.yml`, `release.yml`, `release-target.yml`, `release-packages.yml`, `nightly-build.yml`, `e2e-regression-test.yml`, `auto-update-catalog.yml`, `sync-legacy-os.yml`, `sync-registry-data.yml`, `sync-website-docs.yml`, …). 18 citan `secrets.*` con infraestructura CherryHQ (Tencent Cloud, Sentry, MinerU, AIHubMix, PPIO, `CHERRY_CERT_PATH/KEY/CSP`, `CSC_LINK`, …). `ci.yml` dispara en push a `main`/`release/v*` y PR; **no** en `chatsy-development`. Windows en `release-target.yml` exige runner self-hosted `windows-signing`. | **No existe CI/CD CHATSY.** Riesgo de ejecuciones no deseadas/sincronización con infraestructura Cherry; nunca reutilizar secretos ajenos |
| **Compilación Windows x64** | `pnpm build:win:x64` / `pnpm chatsy:portable:build`. `electron-builder.yml` (HEAD): `win.target: [dir]`; artefacto oficial = ZIP portable autocontenido `CHATSY-STUDIO-<ver>-win-x64-portable.zip` armado por `scripts/chatsy/build-portable-zip.mjs` (staging `.portable-build/`, marcador `chatsy-portable.json`, docs portable, licencias, `SHA256SUMS.txt` interno, `check-chatsy-artifacts.mjs` **antes** de escribir en `dist/`, ZIP + checksums en streaming, limpieza de parciales). Sin NSIS ni SFX en 0.2.x (restos legacy `build/nsis-installer.nsh`). | Artefactos v0.2.2 WIP con placeholders (`@@ZIP_SIZE@@`, `@@SHA256@@` en bitácora); no re-ejecutado en esta misión |
| **Compilación Linux x64** | `pnpm build:linux:x64`; `electron-builder.yml`: `linux.target: [AppImage, deb, rpm]`, `executableName: chatsy-studio`, `artifactName: ${productName}-${version}-${arch}.${ext}`, `maintainer`, entry `.desktop` (`Name: CHATSY STUDIO`, `StartupWMClass`, `mimeTypes: x-scheme-handler/chatsy`), toolset AppImage 1.0.3. `docs/dev/contrib/linux-packaging.md` describe flujo (Docker `almalinux:8-minimal` para `external-app.node`, prebuilds). | **Sin artefactos Linux ni validación real (C-01)**; **TAR.GZ no configurado hoy**; dependencias del entorno Linux sin verificar |
| **Checksums SHA-256** | Implementados: externos `SHA256SUMS-<ver>.txt` y `SHA512SUMS-<ver>.txt` para el ZIP; interno `SHA256SUMS.txt` (1,400 archivos en v0.2.1); verificación con `Get-FileHash`; hashing en streaming (F-03) | Mantener y automatizar en CI; añadir checksums para todo artefacto Linux cuando existan |
| **Firmas digitales** | Windows: `signtoolOptions.sign = scripts/packaging/win-sign.js`, `signingHashAlgorithms: [sha256]`, `signExts: [.node]`; pero artefactos **NotSigned** (A-02). No hay certificado/secretos CHATSY configurados; el workflow upstream usaba `CHERRY_CERT_*`. Linux: sin firma de paquetes/checksums. macOS: `notarize: false` (fuera de alcance). | **A-02 bloqueante para distribución pública**; definir política de firma (Autenticode + opcional firma destacada de checksums) |
| **Versionado semántico** | SemVer pre-1.0 (`0.2.1` en HEAD; `0.2.2` WIP). Versión duplicada en: `package.json`, `CHATSY_VERSION` (`src/shared/utils/constants.ts`), `resources/builtin-agents/cherry-assistant/product-manifest.json`, `resources/cherry-studio/release-history.json`, `electron-builder.yml` (`releaseInfo`), documentación (`IDENTITY.md`) y nombres de artefactos. `CHATSY_UPSTREAM_VERSION = 2.2.8`. Tags existentes: `chatsy-baseline-20261217` + heredados `v2.2.x`. | Sin chequeo automático de consistencia de versión entre esas fuentes; riesgo de deriva (WIP ya muestra docs a 0.2.2 con `package.json` HEAD 0.2.1) |
| **Canales Stable/Beta/Dev** | `UpgradeChannel` interno existente: `LATEST` (estable), `RC` (público beta), `BETA` (preview), pero el actualizador está deshabilitado (`CHATSY_APP_UPDATES_ENABLED = false`). No hay canales operativos ni releases publicados. | Definir canales CHATSY basados en tags/pre-releases de GitHub (propuesta §4.3) |
| **Infraestructura de actualización** | `publish: []` en electron-builder; `AppUpdaterService` (electron-updater) bloqueado por bandera en múltiples rutas; `onAllReady()` retorna si flag falso, no empaquetado o `isPortable()`; `RELEASE_HISTORY_URL = https://updates.chatsy.invalid/release-history.json` (placeholder); `dev-app-update.yml` local `http://127.0.0.1:3378`; `app-update.yml` y `release-history.json` excluidos del paquete. | **Sin feed, sin URLs reales, sin firmas**: el Native Updater no existe operativamente; la vía soportada es actualización manual portable verificada (`PORTABLE_UPDATE_GUIDE.md`) |
| **ARP/NSIS de metadatos** | `win-sign.js` y `nsis-installer.nsh` heredados; no se genera instalador en 0.2.x | Si se reactiva un instalador en el futuro, exige certificado y revisión legal |

## 4.2 Plan CI/CD propuesto (NO implementado — requiere autorización)

Principios: runners estándar de GitHub (`ubuntu-latest`, `windows-latest`), mínimo privilegio (`permissions: contents: read` salvo job de release), **cero secretos de CherryHQ**, acciones fijadas por SHA (recomendado), publicación nunca automática, `environment` con revisores obligatorios para release/firma, sin credenciales reales de proveedores.

### Workflows nuevos propuestos (`.github/workflows/chatsy-*.yml`)

1. **`chatsy-ci.yml` — CHATSY CI** (`on: pull_request`, `push` a `chatsy-development`, `workflow_dispatch`; `concurrency` cancelable):
   - Job `validate` (`ubuntu-latest`): `checkout`, `setup-node` con `.node-version` (26.15.0), pnpm 12.6.0 (corepack/pnpm action), `pnpm install --frozen-lockfile`, `pnpm typecheck:node`, `pnpm typecheck:web`, `pnpm exec oxlint --deny-warnings`, `pnpm exec oxfmt --check .`, `git diff --check`, `pnpm chatsy:branding:check`, `pnpm chatsy:i18n:check`, `pnpm chatsy:providers:check`, `pnpm docs:check` cuando cambien docs.
   - Job `tests` (`ubuntu-latest`): suites dirigidas/main + renderer/shared/scripts/core; en `chatsy-development` se recomienda `pnpm test` completo (o sharding) y ejecutar `release-workflow` en Ubuntu (donde sí hay bash) para eliminar los fallos ambientales F-05 de Windows.
   - Job `build-windows-portable` (`windows-latest`): `pnpm install`, `pnpm build`, `node scripts/chatsy/build-portable-zip.mjs` (o `pnpm chatsy:portable:build`), `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`, publicar como artifact ZIP + checksums. Sin secretos para builds sin firma.
   - Caché: pnpm store, caché de electron-builder y de `download:binaries` (verificar integridad de binarios descargados).
2. **`chatsy-linux.yml` — Linux x64 (manual inicial)** (`workflow_dispatch`; `ubuntu-latest` o contenedor con dependencias de `docs/dev/contrib/linux-packaging.md`):
   - `pnpm install`, checks, `pnpm build`, `electron-builder --linux --x64 --publish never` con targets propuestos **[AppImage, tar.gz, deb, rpm]** (añadir `tar.gz` a `linux.target`); subir artefactos + `SHA256SUMS`/`SHA512SUMS`. Marcar como **unvalidated** hasta cerrar C-01; no habilitar en release estable antes de la validación real.
3. **`chatsy-release.yml` — Release** (`workflow_dispatch` + tag protegido `v*`; `environment: chatsy-release` con revisores obligatorios; `permissions: contents: write` solo en este workflow):
   - Entradas: versión/tag, canal (`stable`/`beta`/`dev`), `draft: true` por defecto.
   - Paso previo obligatorio: verificación de consistencia de versión (`chatsy:version:check`, propuesto: `package.json` = `CHATSY_VERSION` = `product-manifest.json` = `release-history.json` = notas de `electron-builder.yml` = docs de identidad) y ejecución de checks/artifacts check.
   - Descarga/verificación de artefactos compilados; recalcular SHA-256/SHA-512; crear **Draft GitHub Release** con `gh release create --draft` usando notas de `releaseInfo` + resumen en español + avisos de integridad; adjuntar ZIP, checksums, SBOM opcional; **la publicación final la hace el propietario manualmente**.
4. **`chatsy-nightly.yml` (opcional):** build dev programado sin publicación (solo artifact, retención corta), útil para el canal Dev.
5. **Firma Windows (opcional, tras A-02):** paso dentro de `build-windows-portable` o `chatsy-release`: usa secretos del `environment` (`CHATSY_WIN_CERT_PFX_BASE64`, `CHATSY_WIN_CERT_PASSWORD` u opción HSM/OV); ejecuta `win-sign.js`/signtool + sellado de tiempo; verifica con `Get-AuthenticodeSignature` que el estado sea `Valid`; si no hay certificado, el build queda marcado explícitamente `UNSIGNED` y **no** se publica en canal stable.

### Controles y gobierno de repositorio propuestos

- **Desactivar/archivar** los workflows upstream que no aplican a CHATSY (especialmente `release.yml`, `release-target.yml`, `release-packages.yml`, `prepare-release.yml`, `post-release.yml`, `auto-update-catalog.yml`, `sync-website-docs.yml`, `sync-legacy-os.yml`, `nightly-ci-repair.yml`, `backport-release-fixes.yml`, `deploy-release-sync-scf.yml`), evitando ejecuciones con secretos ausentes o acciones contra infraestructura Cherry.
- **Protecciones:** ramas `main` y `chatsy-development` protegidas (PR obligatorio + checks verdes, sin force-push); tags `v*` protegidos; `environment` de release con aprobaciones; Secret scanning + push protection; Dependabot para npm/pnpm y actions.
- **Permisos:** `GITHUB_TOKEN` mínimo; `persist-credentials: false` en checkout; sin secretos disponibles para PR de forks.
- **Cadena de suministro:** acciones de terceros fijadas por SHA; auditoría de dependencias; generar **SBOM** (p. ej. CycloneDX) y, opcionalmente, atestaciones de procedencia (`actions/attest-build-provenance`); revisar el mirror de Electron (`electronDownload.mirror: https://npmmirror.com/mirrors/electron/`) y los binarios descargados en `download:binaries` (fijar y verificar hashes).
- **Checksum y firma:** conservar `SHA256SUMS-<ver>.txt` + `SHA512SUMS-<ver>.txt` externos y `SHA256SUMS.txt` interno; añadir (propuesta) firmas destacadas de los checksums (GPG/minisign) con clave pública publicada en el repo, además de Authenticode en Windows cuando A-02 se cierre.
- **Versionado semántico:** `MAJOR.MINOR.PATCH` (+ `-beta.N`/`-rc.N`); pre-1.0 permite cambios menores incompatibles; `CHATSY_UPSTREAM_VERSION = 2.2.8` es referencia fija, no equivale a SemVer de CHATSY; tag `vX.Y.Z`; nunca reescribir tags/releases publicados; changelog y notas por release.
- **Canales Stable / Beta / Dev (propuesta):**
  - **Dev:** builds de `chatsy-development`/nightly, sin release público ni auto-update; solo artifacts internos.
  - **Beta:** GitHub Pre-release `vX.Y.Z-beta.N` (y `-rc.N`) con advertencia; apto para propietario/auditores.
  - **Stable:** `vX.Y.Z` final solo cuando la matriz v1.0.0 esté aprobada; `latest` de GitHub Release.
  - El enum interno upstream `UpgradeChannel {LATEST, RC, BETA}` permanece sin uso operativo mientras el updater esté deshabilitado; no reutilizarlo sin implementación y consentimiento.
- **Infraestructura de actualización:** mantener la actualización manual portable verificada como vía oficial. Cualquier Native Updater futuro debe: ser opt-in (por defecto desactivado), funcionar solo con manifiesto/artefactos firmados y checksums verificados, respetar `chatsy-data/` y el rollback, no autoinstalar al cerrar (`autoInstallOnAppQuit = false` ya existente), no hacer comprobaciones en modo portable sin consentimiento y no depender de URLs `.invalid` ni de dominios Cherry.

---

# FASE 5 — ROADMAP V1.0.0: MATRIZ DE ACEPTACIÓN

## 5.1 Puertas transversales para v1.0.0

| Puerta | Requisito | Estado actual |
|---|---|---|
| G-01 | Artefactos Windows x64 firmados con Authenticode y verificados (`Get-AuthenticodeSignature` = `Valid`) — A-02 | **Abierta** (NotSigned) |
| G-02 | Revisión legal formal (AGPL, licencias de terceros, marcas/atribución) — N-07 | **Abierta** (avisos presentes; revisión pendiente) |
| G-03 | Linux x64 validado en hardware real y artefactos Linux firmados/hasheados — C-01 | **Abierta** |
| G-04 | Validación en vivo de proveedores con credenciales del propietario (Command Code GOAT, OpenCode Go, CHATSY HOME, SiliconFlow imágenes, OpenRouter) | **Abierta** |
| G-05 | Validación en VM limpia/segunda PC Windows, USB físicos CHATSY PRIME/LAB y Norton en entorno limpio | **Abierta** |
| G-06 | Riesgos residuales A-06/B-01/B-02 evaluados y aceptados por el propietario; sin hallazgos CRITICAL/HIGH abiertos | **Parcial** |
| G-07 | Documentación GitHub completa (README EN + ES, FEATURES, ROADMAP, QUICKSTART, LICENSES, CONTRIBUTING propio, SECURITY) | **Abierta** |
| G-08 | CI/CD CHATSY con checks, builds, checksums y release con aprobaciones | **Abierta** (solo workflows upstream) |
| G-09 | Consistencia de versión automatizada y changelog/notas de release en todas las fuentes | **Parcial** (duplicación manual; riesgo de deriva) |

## 5.2 Matriz de aceptación por objetivo

| # | Objetivo | Estado actual | Criterios de aceptación (medibles) | Evidencia requerida | Dependencias / bloqueadores |
|---|---|---|---|---|---|
| 1 | **Consolidación v0.2.2** | **En progreso (EXTRA):** commits `7b4f29c98f`, `7276deed38`, `b4118a2475`; WIP sin commit (bump/docs/notas con placeholders) | Los 3 hotfixes consolidados y versionados como `0.2.2` en todas las fuentes (`package.json`, `CHATSY_VERSION`, `product-manifest.json`, `release-history.json`, `electron-builder.yml`, `IDENTITY.md`, artefactos); `typecheck:node`/`typecheck:web`/`build`/`oxlint --deny-warnings`/`oxfmt --check`/`git diff --check` verdes; `chatsy:i18n:check` (7,822/425), `chatsy:branding:check`, `chatsy:providers:check` (71/44), `chatsy:artifacts:check` OK; pruebas dirigidas y regresión documentadas sin fallos funcionales (ambientales F-05/F-06 documentados); ZIP `CHATSY-STUDIO-0.2.2-win-x64-portable.zip` + `SHA256SUMS-0.2.2.txt` + `SHA512SUMS-0.2.2.txt` verificados con `Get-FileHash`; artifact check ejecutado antes de escribir en `dist/`; artefactos históricos v0.1.2/v0.2.0/v0.2.1 intactos; validación real desde extracción limpia y actualización 0.2.1→0.2.2 conservando `chatsy-data/`; sin cambios de `appId`, protocolo, layout portable, identidad visual ni autenticación; commit local sin push; aceptación del propietario | Reporte de release `docs/chatsy/RELEASE_V022.md` sin placeholders; `CHANGELOG.md`; `CHATSY_STUDIO_BUILD_PROGRESS.md`; hashes/checksums verificados; evidencia de validación en vivo | Placeholders WIP pendientes; validación en vivo OpenRouter/SiliconFlow/Command Code pendiente; no iniciar cambios de este informe hasta cerrar v0.2.2 |
| 2 | **Native Updater** | **Pendiente / deshabilitado:** `CHATSY_APP_UPDATES_ENABLED = false`, `publish: []`, `isPortable()` omite checks, URL feed placeholder `.invalid` | **Definición del propietario primero** (alcance, canales, opt-in). Criterios mínimos propuestos: documento de diseño aprobado que preserve ALWAYS PORTABLE y el consentimiento; desactivado por defecto; feed HTTPS real con manifiesto y artefactos firmados/checksums verificados; validación de firma/checksum antes de aplicar; nunca autoinstalar al salir; comprobaciones deshabilitadas en modo portable sin permiso; respeto/rollback de `chatsy-data/`; manejo de errores (offline, timeout, 4xx/5xx, corrupción, parcial); pruebas unitarias/integración; revisión de seguridad y privacidad; documentación y UI de consentimiento | Diseño, código, pruebas, evidencia de actualización de una versión anterior a nueva con integridad verificada | Requiere decisión del propietario; firma (A-02) y hosting del feed; definir si aplica solo a distribución instalable o también portable |
| 3 | **Profile Manager** | **Pendiente:** no hay gestor multi-perfil; primitivas: `ProfileService` (perfil/avatar), perfil personal, `CS_DEV_PROFILE_ROOT`, `chatsy-data/profile`, `userDataRelocation` (deshabilitado en portable) | **Definición del propietario primero** (qué es un perfil: usuario local, perfil portable, perfil de agente/asistente). Criterios propuestos: crear/listar/cambiar/renombrar/clonar/exportar/importar perfiles con aislamiento de SQLite, archivos, credenciales, vault, consentimientos y configuración; nombres/identidad de perfil; ruta compatible con `chatsy-data/`; migración sin pérdida; el vault y la reubicación portable siguen funcionando; sin filtrar secretos entre perfiles; pruebas y UI; documentación | Diseño aprobado; pruebas de aislamiento y migración; evidencia manual en Windows; auditoría de seguridad | Requiere definición; no romper ALWAYS PORTABLE ni el vault; coordinar con EXTRA |
| 4 | **Linux x64** | **Parcial / pendiente (C-01):** targets AppImage/deb/rpm configurados; documentación de validación preparada; sin artefactos ni evidencia real | Validación real en Ubuntu x64 (ASUS ROG Ally X): build/checks verdes con Node 26.15.0/pnpm 12.6.0; artefactos **AppImage + TAR.GZ** (añadir target `tar.gz`) + deb/rpm con checksums; arranque en **X11 y Wayland**; GPU AMD/NVIDIA según disponibilidad; título/iconos es-MX y datos; chat/proveedor de prueba; gateway/acceso remoto y anfitrión de agentes; `.desktop` con `Name=CHATSY STUDIO`, `StartupWMClass`, `chatsy://`; sin conexiones externas no autorizadas; registro de comandos/exit codes + capturas; cierre formal de C-01 | Evidencia en entorno Linux real, artefactos + checksums, actualización de `LINUX_VALIDATION_ROG_ALLY_X.md` | Disponibilidad de entorno Linux; targets `tar.gz`; dependencias Docker/rpm/FUSE; A-02 no aplica a Linux pero definir firma de checksums |
| 5 | **Native Artifacts** | **Pendiente / sin definir** (MISIÓN 012 indica expresamente «sin Native Artifacts»); actualmente solo existe ZIP portable Windows + config Linux sin construir | **Definición del propietario primero.** Criterios propuestos: generar artefactos nativos por plataforma de forma reproducible desde CI: Windows portable ZIP (firmado cuando aplique) y Linux AppImage/TAR.GZ/deb/rpm; nombres y metadatos propios (`CHATSY STUDIO`, `chatsy-studio`, `com.chatsy.studio`, licencias y docs portable dentro); checksums SHA-256/SHA-512 + firmas cuando aplique; validación de contenido (`check-chatsy-artifacts`), sin secretos, sin perfiles dev; artefactos retenidos/publicados solo por release aprobado | Definición aprobada; workflows CI/CD; artefactos verificados | Depende de Native Updater (si se relaciona), Linux validado, CI/CD y firma |
| 6 | **Auditoría multiplataforma** | **Parcial:** auditorías Windows v0.1.x–v0.2.1 (NOVA/EXTRA) existentes; sin auditoría Linux ni de conjunto para v1.0.0 | Auditoría independiente de la misma versión candidata en Windows x64 y Linux x64: identidad/branding, portabilidad y rutas, vault, red/privacidad (sin telemetría ni conexiones inesperadas), IPC/permisos/webviews, empaquetado/licencias, workflows CI/CD y gestión de secretos, cadena de suministro, correspondencia docs↔producto; cero hallazgos CRITICAL/HIGH abiertos; riesgos residuales aceptados por el propietario; re-verificación de correcciones | Informe de auditoría versionado (p. ej. `docs/planning`/`docs/chatsy`), evidencias, matriz de riesgos firmada por el propietario | Requiere builds Windows+Linux del mismo candidato y features congeladas |
| 7 | **Primera versión estable (v1.0.0)** | **Pendiente** | Todos los objetivos 1–6 aceptados; puertas G-01…G-09 cerradas (A-02, N-07, C-01, validación viva de proveedores, VM/otra PC/USB, Norton limpio, riesgos residuales aceptados); documentación EN/ES completa y verdadera; CI/CD de release con aprobaciones y checksums/firmas; notas de release y changelog; tag `v1.0.0`; aprobación explícita del propietario; política de soporte de versiones publicada | Checklist de release firmada, enlaces a evidencias, release final publicada solo con autorización | Todo lo anterior; la fecha la decide el propietario (sin estimaciones en este informe) |

**Secuencia recomendada de ejecución (gates):**
`Gate 0` cerrar y commitear v0.2.2 (EXTRA) → `Gate 1` autorización del propietario y reescritura documental + CI CHATSY (sin tocar producto) → `Gate 2` definición de Native Updater, Profile Manager y Native Artifacts → `Gate 3` Linux real + TAR.GZ/AppImage/deb/rpm (C-01) → `Gate 4` firma Authenticode y revisión legal (A-02, N-07) → `Gate 5` validación viva de proveedores + VM/USB (+ Norton limpio) → `Gate 6` auditoría multiplataforma → `Gate 7` v1.0.0 solo con aprobación explícita del propietario.

---

# PROPUESTA DE README (borrador para autorización del propietario)

**Decisión de idioma:** `README.md` en **inglés** (fachada GitHub) y `README.es.md` en **español de México** (espejo completo). El README actual en español (HEAD) sirve como insumo del espejo. Se conserva la misma estructura en ambos.

## Borrador de `README.md` (English)

```markdown
<p align="center"><img src="docs/assets/icon-256.png" alt="CHATSY STUDIO" width="128" /></p>
<h1 align="center">CHATSY STUDIO</h1>
<p align="center">Local-first AI workstation · ALWAYS PORTABLE · Provider-agnostic · Privacy-first</p>
<p align="center">Español (México): README.es.md · Quick Start: QUICKSTART.md · Features: FEATURES.md · Roadmap: ROADMAP.md · Changelog: CHANGELOG.md</p>

> **Status: pre-release / internal candidate (Windows x64 portable).** This is not a public release yet.
> Windows x64 artifacts are **unsigned (Authenticode NotSigned)** — verify SHA-256/SHA-512 before running.
> Live validation with real provider credentials, clean-VM/second-PC validation, physical USB tests and
> Linux x64 validation remain pending.

## What is CHATSY STUDIO?

CHATSY STUDIO is an independent, local-first AI workstation distribution derived from
Cherry Studio 2.2.8 (upstream reference: https://github.com/CherryHQ/cherry-studio; attribution preserved).
It is licensed under **AGPL-3.0-or-later** and is not affiliated with or endorsed by Cherry Studio, CherryHQ or CherryAI.

- **ALWAYS PORTABLE:** the official Windows x64 distribution is a self-contained portable ZIP; all persistent
  data lives in `chatsy-data/` next to the executable (no installer, no Windows Registry, no admin rights, no auto-updates).
- **Provider-agnostic:** 71 built-in provider presets (44 OpenAI-compatible), custom providers, local providers
  (Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX, GPUStack, llama.cpp via OpenAI-compatible endpoints),
  Command Code and OpenCode ACP agents; no silent commercial fallbacks.
- **Privacy-first:** no telemetry, no Cherry Cloud/CherryAI, remote catalogs disabled by default with explicit consent,
  encrypted credential vault (AES-256-GCM + scrypt), offline startup.
- **Extensible:** assistants with JSON import/export, Agent Skills (6 built-in + code-CLI skills), MCP servers
  (in-memory, stdio, URL, OAuth), per-base knowledge (RAG with sqlite-vec + BM25), scheduled tasks, browser/computer-use tools.

## Distribution (Windows x64)

| Asset | Notes |
|---|---|
| `CHATSY-STUDIO-<version>-win-x64-portable.zip` | Self-contained portable ZIP (`win-unpacked` + `chatsy-portable.json`) |
| `SHA256SUMS-<version>.txt` / `SHA512SUMS-<version>.txt` | External checksums for the ZIP |

1. Verify SHA-256/SHA-512 (`Get-FileHash` on Windows; `sha256sum -c` on Linux).
2. Extract the full archive into a writable local folder (or USB drive). Do not run from inside the ZIP.
3. Run `CHATSY STUDIO.exe`.
4. All data is stored in `chatsy-data/` next to the executable. Close the app before moving or updating the folder.

Linux x64 packages (AppImage / TAR.GZ / deb / rpm) are planned; **Linux validation is pending (C-01)** and is not yet supported.

## Features & status

See FEATURES.md for the complete feature matrix with honest status: **verified / partial / experimental / pending**.
Highlights (code-verified, live validation pending where noted): multi-model chat, assistants, Agent Skills, MCP, knowledge bases (RAG),
automation/scheduled tasks, browser/computer-use (partial), document tools (partial), credential vault, portable architecture.

## Documentation

- QUICKSTART.md — install, verify and first steps
- FEATURES.md — capability matrix by status
- ROADMAP.md — milestones toward v1.0.0
- CHANGELOG.md — release history
- SECURITY.md — reporting vulnerabilities and supported versions
- CONTRIBUTING.md — development workflow and checks
- LICENSES.md — licenses and third-party attributions
- `docs/chatsy/` — internal audits, portable architecture, credential vault, validation records (Spanish; English summaries planned)

## Development (from source)

Requirements: Node 26.15.0 and pnpm 12.6.0 (see `.node-version`). Key checks:

```bash
pnpm install
pnpm typecheck:node && pnpm typecheck:web
pnpm build
pnpm exec oxlint --deny-warnings
pnpm exec oxfmt --check .
pnpm chatsy:branding:check && pnpm chatsy:i18n:check && pnpm chatsy:providers:check
```

Portable package build: `pnpm chatsy:portable:build` then `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`.

## Security & privacy

- Do not open public issues for vulnerabilities; see SECURITY.md (GitHub Security Advisories).
- The encrypted vault protects provider credentials and explicit sensitive preferences; it does **not** encrypt conversations,
  attachments, notes, knowledge bases or the full SQLite database. See `docs/chatsy/CREDENTIAL_VAULT.md`.
- If antivirus software (e.g., Norton `IDP.HELU.PSD11`) blocks the artifact: stop, do not disable the antivirus, and report.

## License & attribution

**AGPL-3.0-or-later** — see LICENSE. Based on Cherry Studio 2.2.8; third-party licenses and notices are preserved
in THIRD_PARTY_NOTICES.md, `LICENSE.electron.txt`, `LICENSES.chromium.html` and `resources/licenses/ui`,
and are included in each packaged release. CHATSY STUDIO is not affiliated with or endorsed by Cherry Studio, CherryHQ or CherryAI.
```

*Nota del borrador:* en el README final, los nombres de archivo se convertirán en enlaces relativos Markdown una vez creados los archivos (p. ej. `README.es.md`, `QUICKSTART.md`); este borrador evita esa sintaxis para no romper `docs:check-links` mientras los archivos propuestos no existan.

**Espejo `README.es.md`:** misma estructura y contenido en español de México (estado de pre-release, advertencia de artefactos sin firma, verificación de hashes, distribución Windows portable, sección Linux pendiente de C-01, tabla de documentación, comandos de desarrollo, seguridad/privacidad, licencia AGPL y atribución a Cherry Studio 2.2.8, no afiliación). Debe evitarse cualquier referencia a CherryAI/CherryHQ como soporte del proyecto.

---

# ESTRUCTURA RECOMENDADA DEL REPOSITORIO

```text
chatsy-studio/
├── README.md                  # PROPUESTO: inglés (fachada GitHub)
├── README.es.md               # PROPUESTO: español (México)
├── FEATURES.md                # PROPUESTO: matriz de funcionalidades por estado
├── ROADMAP.md                 # PROPUESTO: hitos 0.2.2 → 0.3.0 → 1.0.0 (sin promesas)
├── CHANGELOG.md               # EXISTENTE: añadir/asegurar resumen EN; historial sin reescribir
├── SECURITY.md                # EXISTENTE: rehacer en inglés (política; detalle técnico en docs/chatsy/SECURITY.md)
├── CONTRIBUTING.md            # REESCRIBIR: CHATSY (hoy es guía de Cherry Studio)
├── QUICKSTART.md              # PROPUESTO: Windows (y Linux cuando C-01 cierre)
├── LICENSES.md                # PROPUESTO: mapa de licencias/atribuciones
├── PRIVACY.md                 # EXISTENTE (ES; resumen EN opcional)
├── THIRD_PARTY_NOTICES.md     # EXISTENTE
├── LICENSE                    # EXISTENTE: AGPL-3.0-or-later
├── CODE_OF_CONDUCT.md         # EXISTENTE (revisar canal de contacto)
├── docs/
│   ├── README.md              # EXISTENTE: índice de documentación (actualizar)
│   ├── planning/              # NUEVO: NOVA_PRE_RELEASE_INTELLIGENCE.md y planes futuros
│   ├── chatsy/                # EXISTENTE: auditorías, validación, vault, portable (ES)
│   ├── user/                  # PROPUESTO: windows-portable.md, linux.md (condicionado a C-01)
│   ├── assets/                # PROPUESTO: icon-256.png (oficial generado) + screenshots/ CHATSY nuevos
│   ├── dev/                   # EXISTENTE: referencias upstream con governance (no romper checks)
│   └── website/               # HEREDADO Cherry: marcar como upstream / archivar (no publicar como CHATSY)
├── .github/
│   ├── workflows/             # PROPUESTO: chatsy-ci.yml, chatsy-linux.yml, chatsy-release.yml, chatsy-nightly.yml
│   │                          #   y desactivar/archivar los 23 workflows upstream no aplicables
│   ├── ISSUE_TEMPLATE/        # ADAPTAR: quitar URLs/etiquetas CherryAI; campos de versión/hash/plataforma
│   ├── pull_request_template.md  # ADAPTAR a CHATSY
│   ├── CODEOWNERS             # ACTUALIZAR: propietario/equipo CHATSY (hoy usuarios upstream)
│   ├── dependabot.yml         # AMPLIAR (npm/pnpm además de github-actions)
│   └── images/                # RETIRAR/ARCHIVAR capturas upstream (no usar en README CHATSY)
├── resources/chatsy-branding/ # EXISTENTE: maestro congelado + generador + manifest
├── scripts/chatsy/            # EXISTENTE: empaquetado portable, checks, branding
├── build/                     # EXISTENTE: copias de iconos/tray generados (no editar a mano)
└── src/, packages/, plugins/, native/, migrations/, patches/, tests/ …  # EXISTENTES (producto)
```

**Nota de governance:** los nuevos archivos de `docs/planning/` y raíz no requieren el frontmatter de `docs/dev/`; sí deben mantener enlaces internos válidos (`pnpm docs:check` revisa enlaces en `docs/`). No se modifica `docs/dev/` ni su governance en esta misión.

---

# RIESGOS Y DEPENDENCIAS

## Riesgos

| ID | Riesgo | Impacto | Estado / mitigación propuesta | Responsable sugerido |
|---|---|---|---|---|
| R-01 | Trabajo concurrente de EXTRA (v0.2.2 WIP sin commit) mientras se planifica | Conflictos si se edita el árbol antes de cerrar v0.2.2 | **Activo y controlado:** no tocar archivos existentes; este informe solo crea un archivo nuevo; coordinar antes de cualquier cambio | NOVA + EXTRA + propietario |
| R-02 | Deriva de versión entre `package.json`, `CHATSY_VERSION`, `product-manifest.json`, `release-history.json`, `electron-builder.yml`, docs | Releases inconsistentes, artefactos con metadatos erróneos | Proponer check CI `chatsy:version:check` y checklist de bump; WIP ya muestra docs 0.2.2 con `package.json` HEAD 0.2.1 | EXTRA / propietario |
| R-03 | Artefactos Windows sin firma Authenticode (A-02); Norton `IDP.HELU.PSD11` y posibles falsos positivos | Bloquea distribución pública; desconfianza/fricción en instalación | Certificado OV/EV + timestamp; verificación `Get-AuthenticodeSignature`; pruebas VM/segunda PC/Norton limpio; no pedir desactivar antivirus | Propietario (cert) + EXTRA |
| R-04 | Revisión legal N-07 pendiente (AGPL, terceros, marcas/atribución Cherry, imágenes) | Riesgo legal si se publica | Avisos existentes (`LICENSE`, `THIRD_PARTY_NOTICES`, `LICENSES.chromium`, Electron); completar revisión formal antes de v1.0.0 | Propietario |
| R-05 | Linux x64 sin validación real (C-01) y sin target TAR.GZ | Anunciar Linux sin soporte real | Validación real en Ubuntu x64 (ROG Ally X) según `LINUX_VALIDATION_ROG_ALLY_X.md`; añadir `tar.gz` y artefactos con checksums | Propietario / equipo Linux |
| R-06 | Updater deshabilitado; feed placeholder `.invalid`; `publish: []` | Native Updater inexistente; usuarios podrían asumir auto-update | Mantener actualización manual verificada; diseñar updater opt-in firmado y con consentimiento antes de prometerlo | Propietario + NOVA/EXTRA |
| R-07 | Workflows upstream con secretos/infra Cherry (Tencent Cloud, Sentry, `CHERRY_CERT_*`, sync website) | Fallos ruidosos o acciones no deseadas en el repo CHATSY | Desactivar/archivar workflows no aplicables; crear workflows `chatsy-*` sin secretos ajenos; mínimo privilegio | Propietario / CI |
| R-08 | Documentación y plantillas heredadas (CONTRIBUTING, ISSUE_TEMPLATE con cherryai.com, CODEOWNERS, `docs/website`, `.github/images`) | Identidad confusa, atribución errónea, soporte mal dirigido | Adaptar/retirar según §3.2; no usar imágenes de Cherry como capturas CHATSY; nuevo `docs/assets/` | Propietario / docs |
| R-09 | Validación en vivo de proveedores pendiente (Command Code GOAT con ventana 2026-12-23 00:00 UTC, SiliconFlow imágenes, OpenRouter, OpenCode Go, CHATSY HOME) | Funcionalidades sin evidencia real | Acción del propietario según `GOAT_LIVE_SMOKE_TEST.md`, `RELEASE_V022.md §7`, `OWNER_ACCEPTANCE_V021.md`; registrar evidencia sin credenciales | Propietario |
| R-10 | Browser/Computer Use con controles habilitados por defecto y automatización de agentes/MCP | Riesgo de seguridad/privacidad si se distribuye sin revisión | Inventariar en FEATURES/SECURITY con estado parcial/experimental; revisar defaults, aprobaciones y alcance antes de release pública | NOVA (auditoría) + propietario |
| R-11 | Vault no cifra conversaciones, adjuntos, KB, notas ni SQLite completa; sin auto-bloqueo; A-06/B-01/B-02 | Expectativa errónea de privacidad total | Documentación explícita (ya existe); aceptación del propietario antes de v1.0.0 | Propietario |
| R-12 | Cadena de suministro: mirror Electron `npmmirror.com`, descargas de binarios ONNX/sherpa al primer uso, dependencias npm, acciones sin pin | Reproducibilidad y seguridad de build | Fijar versiones/hashes, cachear y verificar descargas, SBOM, pin de actions por SHA, revisar mirror | EXTRA / CI |
| R-13 | Sin tags/releases CHATSY públicos; versión pre-1.0 | Comunicación/actualización desordenada | Plan de tags/channels (§4.2); SemVer; draft releases con aprobación | Propietario |
| R-14 | Confusión de marca con Cherry Studio/CherryHQ | Legal/reputacional | Conservar atribución y cláusula de no afiliación; sustituir plantillas upstream; no enlaces comerciales Cherry | Propietario / docs |
| R-15 | Términos «Native Updater», «Profile Manager» y «Native Artifacts» sin definición formal en el repo | Retrabajo/expectativas divergentes | Requerir definición y criterios de aceptación del propietario antes de implementar (FASE 5) | Propietario |
| R-16 | Disponibilidad de recursos para validación (ROG Ally X/Ubuntu, VM, segunda PC, USB, certificado) | Bloqueo temporal de gates v1.0.0 | Preservar pendientes sin declarar cierres; planificar ventanas de prueba | Propietario / EXTRA |
| R-17 | Gobierno documental (`docs:check`, pairing EN/ZH en `docs/dev`) | Romper checks por nuevos docs | Nuevos docs raíz/planning fuera de `docs/dev`; enlaces válidos; no editar docs governance en esta misión | NOVA / docs |

## Dependencias

- **Dependencia bloqueante inmediata:** cierre y commit de la consolidación **v0.2.2** por EXTRA (hoy WIP) antes de introducir cambios documentales/CI en el repo.
- **Decisiones del propietario:** definición y alcance de Native Updater, Profile Manager y Native Artifacts; aprobación de la reescritura documental EN/ES y del plan CI/CD; autorización de capturas/social preview; certificado Authenticode; revisión legal N-07.
- **Entorno y hardware:** Ubuntu x64 en ASUS ROG Ally X (o similar), VM limpia/segunda PC Windows, USB físicos CHATSY PRIME/LAB, entorno sin Norton o con Norton activo controlado.
- **Credenciales del propietario (nunca entregadas a NOVA):** pruebas en vivo de Command Code GOAT, OpenCode Go, CHATSY HOME, SiliconFlow (imágenes) y OpenRouter (identidad).
- **Plataforma GitHub:** protección de ramas/tags, environments con aprobación, configuración de seguridad (secret scanning, push protection) y, si se aprueba, secretos de firma en el environment de release.
- **Código/dependencias existentes:** Node 26.15.0 (`.node-version`), pnpm 12.6.0, Electron/electron-builder 26.15.6, runtime de agentes y binarios descargados; Docker para empaquetado Linux según `linux-packaging.md`.

---

# FUENTES VERIFICADAS (evidencia de esta misión)

- **Git (solo lectura):** `git remote -v`, `git branch --show-current`, `git rev-parse HEAD`, `git log -8 --oneline --decorate`, `git status --short`, `git diff --name-only`, `git diff --stat`, `git show HEAD:<archivo>`, `git tag --sort=-creatordate`.
- **Código/configuración leídos:** `package.json` (HEAD), `electron-builder.yml` (HEAD + diff WIP), `src/shared/utils/constants.ts`, `src/main/services/AppUpdaterService.ts`, `src/main/services/ProfileService.ts`, `src/main/features/knowledge/README.md`, `src/main/features/browser/` (listado), `src/main/ai/mcp/mcpTransportKind.ts` + `servers/` (listado), `src/main/ai/skills/SkillService.ts`, `src/shared/data/preference/preferenceSchemas.ts` (defaults browser/computer_use), `src/shared/data/preference/preferenceTypes.ts` (`UpgradeChannel`), `src/main/ai/mcp/servers/cherryDocumentTools.ts`, `cherryReportArtifacts.ts`, `src/main/ai/mcp/servers/` (22 módulos), `scripts/packaging/win-sign.js`, `.node-version`.
- **Scripts ejecutados sin red:** `node scripts/chatsy/check-providers.mjs` → `Provider registry: 71 providers; 44 OpenAI-compatible`, OpenCode 67 modelos, Command Code 0, presets ACP Command Code/OpenCode presentes; OK.
- **Documentación leída:** `README.md`, `CHANGELOG.md`, `SECURITY.md`, `PRIVACY.md`, `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `CHATSY_STUDIO_BUILD_PROGRESS.md` (tail), `docs/chatsy/IDENTITY.md`, `docs/chatsy/RELEASE_CANDIDATE_V021.md`, `docs/chatsy/AUDIT_V021_EXTRA.md`, `docs/chatsy/UX_FEATURES_V011.md`, `docs/chatsy/PROVIDERS_VALIDATION.md`, `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md` (parcial), `docs/chatsy/CHERRY_FLASH_FEASIBILITY.md` (headings), `docs/chatsy/CHATSY_STUDIO_MASTER_AUDIT.md` (headings/§13), `docs/chatsy/CHATSY_STUDIO_INDEPENDENT_REVIEW.md` (headings), `docs/chatsy/RELEASE_V022.md` (headings, WIP), `docs/dev/references/ai/browser-use-design.md` (§Delivery status), `docs/dev/references/job-and-scheduler/scheduled-tasks-page.md` (intro), `docs/dev/contrib/linux-packaging.md` (headings), `docs/README.md`, `docs/website/README.md`, `resources/chatsy-branding/README.md`, `resources/chatsy-branding/generated/manifest.json` (head), `resources/skills/office-transform/SKILL.md` (head), `docs/dev/AGENTS.md`/`scripts/docsGovernance/verify-doc-frontmatter.ts` (reglas docs).
- **GitHub/config:** `.github/workflows/` (nombres, triggers, uso de `secrets.*`), `.github/CODEOWNERS`, `.github/dependabot.yml`, `.github/ISSUE_TEMPLATE/0_bug_report.yml` (head), `.github/pull_request_template.md` (referencias Cherry), `dev-app-update.yml`, `.github/actions/setup-validation/action.yml` (existencia).
- **Inventario de recursos:** `resources/chatsy-branding/**`, `build/**`, `.github/images/**`, `resources/skills/**`, `resources/code-cli-skills/**`, `resources/builtin-agents/**`, `resources/builtin-mini-apps/`, `resources/code-cli-skills`, `resources/browser/`, `resources/computer-use` (ausencia).
- **No realizado en esta misión:** builds, tests, ejecución de la app, llamadas de red, lectura de credenciales, modificaciones de producto o de EXTRA. Los datos de validación viva se citan de la documentación existente, no se re-ejecutaron.

---

# CIERRE

- **Entregable creado:** `docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md` (este documento). No se modificó ningún archivo existente; no se hicieron commits ni push; el trabajo WIP de EXTRA permanece intacto.
- **Insumos entregados dentro de este informe:** veredicto y verificación del repo (§0), matriz de funcionalidades (§1.2), inventario de branding (§2.1) y propuesta visual (§2.2), estructura documental GitHub y propuesta de README (§3 y sección de README), organización de Releases (§3.3) y docs Windows/Linux (§3.4), estado y plan de distribución/CI/CD (§4), matriz de aceptación v1.0.0 (§5), estructura recomendada del repositorio, riesgos y dependencias, y fuentes verificadas.
- **Siguiente acción:** esperar **autorización del propietario** antes de cualquier modificación del repositorio. Recomendación inmediata: que EXTRA cierre y commitee v0.2.2; después, ejecutar Gate 1 (docs EN/ES + CI CHATSY) como commits separados y revisables.

**VEREDICTO FINAL: APPROVED WITH CONDITIONS** (planificación completa y verificable; toda modificación del repositorio queda condicionada a autorización del propietario, al cierre de v0.2.2 por EXTRA y a los gates definidos en §5).

