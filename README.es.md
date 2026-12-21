<p align="center">
  <img src="docs/assets/banner.png" alt="CHATSY STUDIO — Your AI. Your Data. Your Freedom." width="1280" />
</p>

<p align="center">
  <img src="docs/assets/icon-256.png" alt="Logotipo CHATSY STUDIO" width="96" height="96" />
</p>

<h1 align="center">CHATSY STUDIO</h1>

<p align="center"><strong>Your AI. Your Data. Your Freedom.</strong></p>
<p align="center"><strong>ALWAYS PORTABLE · ALWAYS UPDATED · ALWAYS YOURS</strong><br/>LOCAL FIRST · PRIVACY FIRST · MULTI-MODEL · NO VENDOR LOCK-IN · NO MANDATORY SUBSCRIPTIONS</p>

<p align="center"><a href="README.md">English</a> · <a href="QUICKSTART.es.md">Inicio rápido</a> · <a href="FEATURES.md">Funciones (EN)</a> · <a href="PROVIDERS.md">Proveedores (EN)</a> · <a href="ROADMAP.md">Roadmap (EN)</a> · <a href="docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md">Lanzamiento del repositorio (EN)</a></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-AGPL--3.0--or--later-blue.svg" alt="Licencia: AGPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/estado-v0.3.1%20candidato%20pre--release-orange.svg" alt="Estado: candidato pre-release v0.3.1 — solo borrador" />
  <img src="https://img.shields.io/badge/plataforma-Windows%20x64%20portable-0078D6.svg" alt="Plataforma: Windows x64 portable" />
  <img src="https://img.shields.io/badge/plataforma-Linux%20x64%20(validaci%C3%B3n%20pendiente)-lightgrey.svg" alt="Plataforma: Linux x64 validación pendiente" />
  <img src="https://img.shields.io/badge/versi%C3%B3n-0.3.1-blue.svg" alt="Versión 0.3.1" />
</p>

> **Estado: candidato pre-release v0.3.1 — código fuente sincronizado en el repositorio oficial; solo release en borrador, no es una versión estable publicada.**
> Evidencia de validación local de v0.3.1 (2026-12-20, commit fuente `b5393e94f1`): **190/190 pruebas dirigidas aprobadas** en 18 archivos, **validación dinámica aislada Windows x64 PASS (51/51 aserciones)** con actualización real `0.3.0 → 0.3.1`, rollback con cuarentena, respaldo integral de `chatsy-data` y health check preboot, y artefactos históricos intactos. El ZIP portable Windows x64 **no está firmado (Authenticode `NotSigned`, A-02 abierto)**; verifica SHA-256 / SHA-512 antes de ejecutarlo. La base del Native Updater está implementada pero **deshabilitada** (`CHATSY_APP_UPDATES_ENABLED = false`); no hay claves, feed ni Authenticode de producción provisionados. La validación física, Linux x64 (C-01), proveedores con credenciales reales, VM limpia/segunda PC/USB físico y la revisión legal formal (N-07) siguen pendientes. Linux x64 está **pendiente de validación**; Android es un proyecto móvil separado **pendiente de desarrollo** y no se distribuye desde este repositorio de escritorio. Consulta [SECURITY.es.md](SECURITY.es.md), [ROADMAP.md](ROADMAP.md), [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md) y [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md).

## ¿Qué es CHATSY STUDIO?

CHATSY STUDIO es una estación de trabajo de inteligencia artificial local-first para Windows x64 (con objetivo Linux x64 pendiente de validación) que reúne proveedores remotos, modelos locales, asistentes, Agent Skills, servidores MCP, bases de conocimiento y automatización en un solo espacio portable. La distribución oficial de Windows es un ZIP autocontenido: los datos persistentes viven en `chatsy-data/` junto a `CHATSY STUDIO.exe`; no hay instalador, no requiere administrador y no escribe en el Registro de Windows. La base del Native Updater v0.3.1 está integrada detrás de una bandera deshabilitada: las actualizaciones automáticas de producción **no están habilitadas** y la ruta de actualización soportada sigue siendo manual y verificada con checksums.

Es un **derivado independiente** basado en [Cherry Studio 2.2.8](https://github.com/CherryHQ/cherry-studio) (`CHATSY_UPSTREAM_VERSION = '2.2.8'`), con licencia **AGPL-3.0-or-later** y atribuciones de licencias upstream conservadas. CHATSY STUDIO **no está afiliado ni respaldado por Cherry Studio, CherryHQ o CherryAI**.

## Principios del producto (principios de diseño, no afirmaciones de funciones)

Estos principios guían el producto. Algunos ya están reflejados por completo y otros son objetivos; [docs/PRINCIPLES.md](docs/PRINCIPLES.md) distingue principios, funciones verificadas y trabajo futuro.

- **ALWAYS PORTABLE** — el artefacto oficial Windows x64 es un ZIP portable autocontenido; los datos persisten en `chatsy-data/`, sin instalador, Registro de Windows ni permisos de administrador.
- **ALWAYS YOURS / LOCAL FIRST / PRIVACY FIRST** — núcleo operable sin conexión; sin telemetría (`CHATSY_TELEMETRY_ENABLED = false`); sin Cherry Cloud/CherryAI; catálogos remotos desactivados por defecto y contactados solo con consentimiento explícito; almacén cifrado de credenciales para secretos explícitos.
- **MULTI-MODEL / NO VENDOR LOCK-IN** — 71 presets de proveedor (44 compatibles con OpenAI según `pnpm chatsy:providers:check`), proveedores personalizados OpenAI-compatibles, opciones de inferencia local, agentes ACP Command Code / OpenCode y Agent Skills; sin fallback comercial silencioso.
- **NO MANDATORY SUBSCRIPTIONS** — tú aportas tus propias API keys o modelos locales; no se requiere una suscripción para ejecutar la aplicación.
- **ALWAYS UPDATED** — la ruta de actualización verificada hoy es la **actualización manual portable verificada con checksums**. La base del Native Updater (cliente HTTPS, verificación Ed25519 de descriptor/manifiesto, SemVer/canales, staging/journal transaccional, reautenticación del helper, respaldo integral de `chatsy-data`, rollback/cuarentena, estado anti-replay y health check) está implementada en v0.3.0/v0.3.1 pero permanece **deshabilitada** (`CHATSY_APP_UPDATES_ENABLED = false`). La activación productiva requiere claves del propietario, feed público, Authenticode y validación de campo; consulta [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).

## Funciones verificadas en v0.3.1

Consulta [FEATURES.md](FEATURES.md) para la matriz completa de estados (verificada / parcial / experimental / pendiente / fuera de alcance) y [PROVIDERS.md](PROVIDERS.md) para el inventario de proveedores.

| Área | Qué existe en v0.3.1 |
|---|---|
| Chat multi-modelo | Chat en streaming, herramientas, razonamiento, adjuntos, asistentes, ramas de tema/exportación; OpenAI-compatible, Anthropic, Gemini/Vertex, Bedrock y proveedores personalizados |
| Proveedores y modelos locales | **71 presets en el registro / 44 OpenAI-compatible**; Command Code (0 modelos remotos incluidos) y OpenCode Go (67 modelos en `provider-models.json`); Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX, GPUStack, ComfyUI y endpoints locales OpenAI-compatibles |
| Asistentes, Skills y MCP | Asistentes integrados CHATSY Assistant, Doctor y Support; Agent Skills; servidores MCP, OAuth, vistas previas de recursos y observación; catálogos conectables con consentimiento |
| Conocimiento y automatización | Bases de conocimiento (RAG) con índices locales SQLite/en memoria; programador y automatización por eventos MCP; módulos de navegador y uso de computadora marcados como parciales/experimentales |
| Portabilidad y privacidad | ZIP portable con `chatsy-data/`, almacén de credenciales scrypt + AES-256-GCM, sin telemetría, catálogos remotos con opt-in, español (México) por defecto entre 19 locales; redacción de logs por campos y patrones v0.2.4 (mejor esfuerzo, no DLP) |
| Base del Native Updater (implementada, deshabilitada) | Feed HTTPS de descriptor/manifiesto; firmas Ed25519 y mapa de revocación; canales SemVer `dev < beta/rc < stable`; transacción con staging/journal; el helper revalida descriptor, manifiesto, ZIP y árbol extraído; respaldo integral verificado de `chatsy-data`, rollback con cuarentena y estado anti-replay durable `updates/state.json`. **Deshabilitada** en distribución (`CHATSY_APP_UPDATES_ENABLED = false`; mapa de claves fijadas vacío; sin feed/claves de producción) |
| Integridad del release | ZIP portable Windows x64 de **449,495,914 bytes**; SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`; SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`; archivos externos `SHA256SUMS-0.3.1.txt` y `SHA512SUMS-0.3.1.txt`; `SHA256SUMS.txt` interno con 1,400 entradas |

Verificación adicional registrada en [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md), [docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md) y [docs/chatsy/NATIVE_UPDATER_VALIDATION.md](docs/chatsy/NATIVE_UPDATER_VALIDATION.md): `app.asar` (20,498 entradas), 432 licencias/avisos, 4,555 archivos de texto empaquetados, 14 marcadores prohibidos ausentes, 1,401 archivos históricos y 1,400 hashes internos intactos; la reauditoría DIESEL v0.3.1 cerró POS-015-01..04 sin bloqueadores nuevos relacionados. La evidencia v0.2.2/v0.2.3/v0.2.4 permanece documentada en sus informes de release.

## Capturas reales de la aplicación

Son capturas reales de ejecuciones de validación de CHATSY STUDIO (perfiles limpios/de prueba, sin datos personales). La procedencia, versiones de build y hashes SHA-256 están en [docs/assets/screenshots/README.md](docs/assets/screenshots/README.md). Corresponden a builds v0.2.1/v0.2.2 y no se presentan como capturas de v0.3.1; nuevas capturas de v0.3.1 requieren ejecuciones reales de validación.

| Bienvenida / onboarding (captura v0.2.1) | Espacio de trabajo principal (captura v0.2.2) |
|---|---|
| ![Pantalla de bienvenida](docs/assets/screenshots/01-welcome.png) | ![Espacio de trabajo principal](docs/assets/screenshots/02-main-workspace.png) |
| **Chat en español (México) con texto Unicode (captura v0.2.2)** | **Almacén de credenciales (captura v0.2.1)** |
| ![Chat con texto Unicode](docs/assets/screenshots/03-chat-es-mx.png) | ![Almacén de credenciales](docs/assets/screenshots/04-credential-vault.png) |

![Pantalla de consentimiento de catálogos remotos](docs/assets/screenshots/05-remote-catalog-consent.png)

*Nota: las capturas son evidencia sin edición; las capturas de mayor calidad para proveedores, Skills/MCP y conocimiento siguen pendientes de capturas reales proporcionadas por el propietario. No se fabricó ninguna captura, modelo ni resultado.*

## Inicio rápido (Windows x64 portable)

Guía completa: [QUICKSTART.es.md](QUICKSTART.es.md) · [English](QUICKSTART.md) · guía detallada [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md).

1. Obtén `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` y sus archivos de checksums desde el canal oficial autorizado de CHATSY STUDIO (nunca de terceros). La release v0.3.1 es un **borrador pre-release** pendiente de gates de distribución; no hay versión estable publicada.
2. Verifica SHA-256 y SHA-512 con `Get-FileHash` de PowerShell contra `SHA256SUMS-0.3.1.txt` / `SHA512SUMS-0.3.1.txt`.
3. Extrae **todo** el ZIP en una carpeta local escribible o unidad USB. No lo ejecutes desde dentro del ZIP ni en una carpeta de solo lectura.
4. Ejecuta `CHATSY STUDIO.exe`. Todos los datos persistentes se crean en `chatsy-data/` junto al ejecutable (se requieren al menos 64 MiB libres).
5. Para actualizar manualmente, sigue [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md): cierra la app, conserva `chatsy-data/`, extrae el ZIP nuevo en una carpeta nueva y vacía y copia `chatsy-data/`. **Nunca elimines `chatsy-data/`.**

Linux x64 **todavía no es compatible** — la validación (C-01) está pendiente; consulta [docs/user/linux.es.md](docs/user/linux.es.md) y [docs/user/linux.md](docs/user/linux.md). Android está planificado como proyecto móvil separado y está **pendiente de desarrollo**; no se compila ni distribuye ninguna app Android desde este repositorio de escritorio. macOS está fuera del alcance de este repositorio.

## Documentación

| Documento | Propósito |
|---|---|
| [README.md](README.md) | README principal en inglés |
| [QUICKSTART.es.md](QUICKSTART.es.md) · [QUICKSTART.md](QUICKSTART.md) | Inicio rápido con la distribución portable Windows |
| [FEATURES.md](FEATURES.md) | Matriz honesta de funciones (EN) |
| [PROVIDERS.md](PROVIDERS.md) | Inventario verificado de proveedores (EN) |
| [ROADMAP.md](ROADMAP.md) | Alcance congelado v1.0.0 y backlog post-v1.0.0 (CHATSY Intelligence Monitor, generación de video) |
| [SECURITY.es.md](SECURITY.es.md) · [SECURITY.md](SECURITY.md) | Política de seguridad, reporte, integridad y limitaciones conocidas |
| [PRIVACY.md](PRIVACY.md) · [PRIVACY.en.md](PRIVACY.en.md) | Tratamiento de datos y privacidad (local-first, sin telemetría) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Flujo de desarrollo, checks, DCO y reglas del repositorio |
| [LICENSES.md](LICENSES.md) | Mapa de licencias AGPL y atribuciones de terceros |
| [docs/PRINCIPLES.md](docs/PRINCIPLES.md) | Principios de diseño vs funciones verificadas vs objetivos futuros |
| [docs/VISUAL_IDENTITY.md](docs/VISUAL_IDENTITY.md) · [docs/assets/README.md](docs/assets/README.md) | Identidad visual oficial, banner, logotipo, social preview y reglas de capturas |
| [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) | Canales, checksums, firma, manifiestos y distribución pública sin credenciales privadas |
| [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md) · [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md) | Política permanente de vigilancia upstream y tracker de referencia |
| [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md) · [docs/user/windows-portable.md](docs/user/windows-portable.md) | Guía detallada Windows portable (ES-MX / EN) |
| [docs/user/linux.es.md](docs/user/linux.es.md) · [docs/user/linux.md](docs/user/linux.md) | Estado Linux x64 y guía de validación planificada (ES-MX / EN) |
| [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md) · [docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md) · [docs/chatsy/NATIVE_UPDATER_VALIDATION.md](docs/chatsy/NATIVE_UPDATER_VALIDATION.md) | Contrato, informe de implementación y evidencia de validación del Native Updater |
| [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md) | Plan de activación productiva v0.3.2: claves, custodia, firma, canales, Authenticode y decisiones del propietario |
| [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md) · [docs/chatsy/RELEASE_V031_PRELIMINARY_NOTES.md](docs/chatsy/RELEASE_V031_PRELIMINARY_NOTES.md) | Evidencia de release v0.3.1 y notas del borrador pre-release |
| [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) | Informe de lanzamiento del repositorio oficial (MISIÓN 017), checklist de publicación, evidencia remota y matriz de decisiones del propietario |
| [docs/chatsy/FINAL_ARCHITECTURE_REVIEW.md](docs/chatsy/FINAL_ARCHITECTURE_REVIEW.md) · [docs/chatsy/LOCAL_AI_ARCHITECTURE.md](docs/chatsy/LOCAL_AI_ARCHITECTURE.md) · [docs/chatsy/CHATSY_HOME_DECOUPLING_PLAN.md](docs/chatsy/CHATSY_HOME_DECOUPLING_PLAN.md) · [docs/chatsy/UNIVERSAL_INTEGRATION_CONTRACT.md](docs/chatsy/UNIVERSAL_INTEGRATION_CONTRACT.md) | Arquitectura final (MISIÓN 019), contratos LOCAL AI/BYOLLM y desacoplamiento de CHATSY HOME (solo diseño; sin implementación) |
| [docs/chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md](docs/chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md) · [docs/chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md](docs/chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md) · [docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md](docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md) · [docs/chatsy/FIRST_PUBLIC_RELEASE_GATE.md](docs/chatsy/FIRST_PUBLIC_RELEASE_GATE.md) | Reconciliación de la auditoría de MISIÓN 021 (MISIÓN 019-A), paquetes de implementación para MISIONES 022/023 y gate obligatorio de primera publicación (documental; sin implementación) |
| [docs/chatsy/WAVE_ZERO_CONTRACTS.md](docs/chatsy/WAVE_ZERO_CONTRACTS.md) · [docs/chatsy/OWNER_DECISIONS_REQUIRED.md](docs/chatsy/OWNER_DECISIONS_REQUIRED.md) · [docs/chatsy/SHARED_CONTRACTS_VALIDATION.md](docs/chatsy/SHARED_CONTRACTS_VALIDATION.md) · [docs/chatsy/PARALLEL_IMPLEMENTATION_HANDOFF.md](docs/chatsy/PARALLEL_IMPLEMENTATION_HANDOFF.md) | Contratos compartidos de OLA 0 (MISIÓN 019-B), decisiones del propietario y handoff de implementación paralela (solo contratos/pruebas; sin funcionalidad) |
| [docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md](docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md) · [docs/chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md](docs/chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md) · [docs/chatsy/TASTE_ENGINE_ACCEPTANCE_TESTS.md](docs/chatsy/TASTE_ENGINE_ACCEPTANCE_TESTS.md) | Diseño de CHATSY TASTE ENGINE (MISIONES 018/019), matriz de condiciones y plan de aceptación (solo diseño; ninguna prueba ejecutada) |
| [docs/chatsy/PHYSICAL_PORTABLE_VALIDATION.md](docs/chatsy/PHYSICAL_PORTABLE_VALIDATION.md) · [docs/chatsy/MISSION_019_REPORT.md](docs/chatsy/MISSION_019_REPORT.md) | Evidencia física portable (MISIÓN 016) e informe final de MISIÓN 019 |
| [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md) | Auditoría de inteligencia upstream (v2.2.9, PRs solicitados, hallazgos de seguridad) |
| [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md) · [docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md) · [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](docs/chatsy/REPOSITORY_REVAMP_NOVA.md) | Auditoría de workflows de GitHub, inventario de workflows heredados en cuarentena e informe de renovación del repositorio |
| [docs/README.md](docs/README.md) | Índice de documentación (docs CHATSY, guías, release, assets, docs heredados) |
| [CHANGELOG.md](CHANGELOG.md) | Historial de versiones |
| [docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) · [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md) · [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) · [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md) | Identidad, evidencia de validación, alcance del almacén y notas de antivirus |

## Proveedores y modelos locales

Consulta [PROVIDERS.md](PROVIDERS.md) para la lista completa de los 71 presets del registro. Destacan OpenAI, Anthropic, Gemini, Vertex AI, Azure OpenAI, OpenRouter, SiliconFlow (endpoint global por defecto; preset regional SiliconFlow CN), DeepSeek, Groq, Mistral, xAI/Grok, GitHub Copilot, Amazon Bedrock, Hugging Face, ModelScope, Zhipu, Moonshot, Qianwen/DashScope, Doubao, MiniMax, NVIDIA, Together, Fireworks, Perplexity, Jina, VoyageAI, Cerebras, Poe, ComfyUI y gateways como Vercel AI Gateway, LiteLLM y New API. Las opciones locales/autoalojadas incluyen Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX y GPUStack; `llama.cpp` puede conectarse mediante un endpoint OpenAI-compatible. Los presets de agentes ACP incluyen Command Code y OpenCode Go. El check de registro cuenta 71 presets (44 OpenAI-compatible); la validación aislada previa v0.2.2 observó 73 entradas en `GET /providers` porque incluye entradas sembradas/personalizadas/de runtime. La validación en vivo con credenciales reales sigue pendiente para la mayoría.

## Resumen de seguridad y privacidad

- **Sin telemetría, sin subida remota de errores, sin Cherry Cloud/CherryAI, sin comprobaciones automáticas de actualización en modo portable** (`CHATSY_TELEMETRY_ENABLED = false`, `CHATSY_APP_UPDATES_ENABLED = false`). Los catálogos remotos están desactivados por defecto y requieren consentimiento explícito. El binario distribuible v0.3.1 no lee habilitación, feed ni claves del updater desde variables de entorno.
- **Almacén de credenciales:** scrypt (`N=32768, r=8, p=1`, límite de memoria 64 MiB) + AES-256-GCM; cifra credenciales explícitas y preferencias sensibles únicamente. **No** cifra conversaciones, adjuntos, notas, bases de conocimiento, respaldos generales ni toda la base SQLite. Ver [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- **Integridad del artefacto:** los artefactos Windows v0.3.1 no están firmados (`NotSigned`, A-02 pendiente); verifica siempre SHA-256/SHA-512 antes de ejecutar. Nunca desactives el antivirus; si Norton bloquea, detente y documéntalo como `BLOCKED` (ver [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md)).
- **Advertencia sobre logs:** v0.2.3/v0.2.4 endurecieron la redacción de `LoggerService` para claves sensibles y patrones de credenciales reconocidos (Basic/Bearer, cabeceras, PEM, Stripe/Slack/GitHub/Google/Azure, URLs, JWT, AWS y prefijos de proveedores), pero es **mejor esfuerzo, no DLP**: secretos arbitrarios sin formato reconocido o texto libre bajo nombres no sensibles pueden persistir. Revisa los logs antes de compartirlos y evita adjuntar diagnósticos crudos con secretos. Ver [PRIVACY.md](PRIVACY.md) y [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).
- **Reporte de vulnerabilidades:** no abras issues públicos con detalles explotables. Sigue [SECURITY.es.md](SECURITY.es.md) / [SECURITY.md](SECURITY.md) (GitHub Security Advisories). Los riesgos residuales y auditorías están en [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).

## Desarrollo desde el código

Requisitos: **Node.js 26.15.1** (`.node-version`; engines `>=26.15.1 <27`) y **pnpm 12.6.0+sha512** (fijado en `package.json`). Ver [CONTRIBUTING.md](CONTRIBUTING.md).

```powershell
pnpm install --frozen-lockfile
pnpm typecheck:node
pnpm typecheck:web
pnpm build
pnpm exec oxlint --deny-warnings
pnpm exec oxfmt --check .
pnpm chatsy:branding:check
pnpm chatsy:i18n:check
pnpm chatsy:providers:check
pnpm chatsy:version:check
pnpm docs:check
pnpm chatsy:artifacts:check
```

Compilación portable: `pnpm chatsy:portable:build` encadena `pnpm build` y el script del ZIP; la salida intermedia va a `.portable-build/` y no se deben sobrescribir los artefactos históricos de `dist/`. La suite completa `release-workflow` requiere `bash` (no disponible por defecto en Windows); no confundas fallos ambientales con regresiones de producto.

## Canales de release y roadmap

- **Hoy:** candidato pre-release v0.3.1, solo Windows x64 portable; código fuente publicado en el repositorio oficial y **borrador** de release preparado, **sin tag público ni versión estable publicada**. El ZIP no está firmado. GitHub Actions está **deshabilitado** a nivel repositorio; los cuatro workflows CHATSY (`chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`) están presentes en `.github/workflows/` pero inactivos, y los 25 workflows heredados de upstream están en cuarentena bajo `.github/workflows-disabled/upstream/`. Ver [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md), [docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md) y [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md).
- **Alcance congelado v1.0.0 (restante):** activación productiva del Native Updater, Validación SSD/USB, Profile Manager, validación Linux x64, Native Artifacts y Seguridad/estabilidad/auditoría final. No se añaden otras funciones a v1.0.0 sin autorización del propietario.
- **Backlog post-v1.0.0:** **CHATSY Intelligence Monitor — PRIORIDAD ALTA** (tokens de sesión/caché, distribución de contexto, cuotas por proveedor cuando estén disponibles, costos, velocidad de generación, estado Git, Skills/MCP/memoria/RAG, métricas de RAM/VRAM/modelos locales; solo métricas disponibles o estimaciones etiquetadas como tales) y **generación de video** (futuro). Ver [ROADMAP.md](ROADMAP.md).

## Vigilancia upstream

CHATSY STUDIO monitorea permanentemente [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio). Referencia registrada en [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md): Cherry Studio **2.2.8** (`c7f224673d6e9e1e56344232308daee827d8091b`). La auditoría 001 verificó independientemente la release oficial **v2.2.9** (`7ad25442d33eb358284edb2edba012f1143ef86c`), los cinco PRs solicitados y reportes recientes de seguridad/estabilidad; los hallazgos se clasifican en ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED en [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md). Ningún código upstream se fusiona automáticamente; siempre se evalúan branding, portabilidad, Native Updater, Profile Manager y compatibilidad Linux. El workflow de vigilancia upstream está presente pero inactivo mientras Actions esté deshabilitado; política en [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md).

## Licencia, código fuente correspondiente y créditos

**AGPL-3.0-or-later** — ver [LICENSE](LICENSE) y [LICENSES.md](LICENSES.md). **Código fuente correspondiente:** el código fuente completo de CHATSY STUDIO v0.3.1 es el repositorio oficial <https://github.com/doc-haz/chatsy-studio> en el commit `b5393e94f113d7643b8a83b161b0a46783b868a8` y las actualizaciones posteriores de documentación del repositorio; los archivos fuente y los scripts de build/empaquetado están incluidos en este repositorio. La revisión legal de obligaciones AGPL y de terceros (**N-07**) sigue pendiente. Basado en Cherry Studio 2.2.8; las atribuciones upstream y avisos de terceros se conservan en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), `LICENSE.electron.txt`, `LICENSES.chromium.html` (raíz del artefacto empaquetado), `resources/licenses/ui` y los archivos de licencia incluidos en `resources/app.asar` / `app.asar.unpacked`. Las marcas y logotipos de terceros pertenecen a sus dueños y se usan solo para identificación. CHATSY STUDIO no está afiliado ni respaldado por Cherry Studio, CherryHQ o CherryAI.

Consulta [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Repositorio oficial: <https://github.com/doc-haz/chatsy-studio>
