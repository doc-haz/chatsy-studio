<p align="center">
  <img src="docs/assets/banner.png" alt="CHATSY STUDIO — Your AI. Your Data. Your Freedom." width="1280" />
</p>

<p align="center">
  <img src="docs/assets/icon-256.png" alt="Logotipo CHATSY STUDIO" width="96" height="96" />
</p>

<h1 align="center">CHATSY STUDIO</h1>

<p align="center"><strong>Your AI. Your Data. Your Freedom.</strong></p>
<p align="center"><strong>ALWAYS PORTABLE · ALWAYS UPDATED · ALWAYS YOURS</strong><br/>LOCAL FIRST · PRIVACY FIRST · MULTI-MODEL · NO VENDOR LOCK-IN · NO MANDATORY SUBSCRIPTIONS</p>

<p align="center"><a href="README.md">English</a> · <a href="QUICKSTART.es.md">Inicio rápido</a> · <a href="FEATURES.md">Funciones (EN)</a> · <a href="PROVIDERS.md">Proveedores (EN)</a> · <a href="ROADMAP.md">Roadmap (EN)</a></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-AGPL--3.0--or--later-blue.svg" alt="Licencia: AGPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/estado-v0.2.2%20candidato%20consolidado-orange.svg" alt="Estado: candidato consolidado v0.2.2 — sin publicación pública" />
  <img src="https://img.shields.io/badge/plataforma-Windows%20x64%20portable-0078D6.svg" alt="Plataforma: Windows x64 portable" />
  <img src="https://img.shields.io/badge/plataforma-Linux%20x64%20(validaci%C3%B3n%20pendiente)-lightgrey.svg" alt="Plataforma: Linux x64 validación pendiente" />
  <img src="https://img.shields.io/badge/versi%C3%B3n-0.2.2-blue.svg" alt="Versión 0.2.2" />
</p>

> **Estado: candidato consolidado v0.2.2 — todavía no es una publicación pública.**
> Evidencia de validación local (2026-12-20): **3 arranques, 99/99 aserciones**, actualización `0.2.1 → 0.2.2` conservando **271 archivos de `chatsy-data` idénticos byte a byte** y artefactos históricos preservados con **1,401 archivos / 1,400 entradas internas SHA-256 intactas**. El ZIP portable Windows x64 **no está firmado (Authenticode `NotSigned`, A-02 abierto)**; verifica SHA-256 / SHA-512 antes de ejecutarlo. La validación en vivo con credenciales reales de proveedores, la confirmación de identidad OpenRouter, la generación real de imágenes de SiliconFlow, la validación en VM limpia/segunda PC, en USB/SSD físico, Linux x64 y la revisión legal formal siguen pendientes. Consulta [SECURITY.es.md](SECURITY.es.md), [ROADMAP.md](ROADMAP.md) y [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md).

## ¿Qué es CHATSY STUDIO?

CHATSY STUDIO es una estación de trabajo de inteligencia artificial local-first para Windows x64 (con objetivo planificado Linux x64) que reúne proveedores remotos, modelos locales, asistentes, Agent Skills, servidores MCP, bases de conocimiento y automatización en un solo espacio portable. La distribución oficial de Windows es un ZIP autocontenido: los datos persistentes viven en `chatsy-data/` junto a `CHATSY STUDIO.exe`; no hay instalador, no requiere administrador, no escribe en el Registro de Windows ni incluye actualizador automático en v0.2.2.

Es un **derivado independiente** basado en [Cherry Studio 2.2.8](https://github.com/CherryHQ/cherry-studio) (`CHATSY_UPSTREAM_VERSION = '2.2.8'`), con licencia **AGPL-3.0-or-later** y atribuciones de licencias upstream conservadas. CHATSY STUDIO **no está afiliado ni respaldado por Cherry Studio, CherryHQ o CherryAI**.

## Principios del producto (principios de diseño, no afirmaciones de funciones)

Estos principios guían el producto. Algunos ya están reflejados por completo y otros son objetivos; [docs/PRINCIPLES.md](docs/PRINCIPLES.md) distingue principios, funciones verificadas y trabajo futuro.

- **ALWAYS PORTABLE** — el artefacto oficial Windows x64 es un ZIP portable autocontenido; los datos persisten en `chatsy-data/`, sin instalador, Registro, permisos de administrador ni actualizaciones automáticas.
- **ALWAYS YOURS / LOCAL FIRST / PRIVACY FIRST** — núcleo operable sin conexión; sin telemetría (`CHATSY_TELEMETRY_ENABLED = false`); sin Cherry Cloud/CherryAI; catálogos remotos desactivados por defecto y contactados solo con consentimiento explícito; almacén cifrado de credenciales para secretos explícitos.
- **MULTI-MODEL / NO VENDOR LOCK-IN** — 71 presets de proveedor (44 compatibles con OpenAI según `pnpm chatsy:providers:check`), proveedores personalizados OpenAI-compatibles, opciones de inferencia local, agentes ACP Command Code / OpenCode y Agent Skills; sin fallback comercial silencioso.
- **NO MANDATORY SUBSCRIPTIONS** — tú aportas tus propias API keys o modelos locales; no se requiere una suscripción para ejecutar la aplicación.
- **ALWAYS UPDATED** — la ruta de actualización verificada hoy es la **actualización manual portable verificada con checksums**. El Native Updater está especificado ([NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md)) pero permanece pendiente/deshabilitado (`CHATSY_APP_UPDATES_ENABLED = false`).

## Funciones verificadas en v0.2.2

Consulta [FEATURES.md](FEATURES.md) para la matriz completa de estados (verificada / parcial / experimental / pendiente / fuera de alcance) y [PROVIDERS.md](PROVIDERS.md) para el inventario de proveedores.

| Área | Qué existe en v0.2.2 |
|---|---|
| Chat multi-modelo | Chat en streaming, herramientas, razonamiento, adjuntos, asistentes, ramas de tema/exportación; OpenAI-compatible, Anthropic, Gemini/Vertex, Bedrock y proveedores personalizados |
| Proveedores y modelos locales | **71 presets en el registro / 44 OpenAI-compatible**; Command Code (0 modelos remotos incluidos) y OpenCode Go (67 modelos en `provider-models.json`); Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX, GPUStack, ComfyUI y endpoints locales OpenAI-compatibles |
| Asistentes, Skills y MCP | Asistentes integrados CHATSY Assistant, Doctor y Support; Agent Skills; servidores MCP, OAuth, vistas previas de recursos y observación; catálogos conectables con consentimiento |
| Conocimiento y automatización | Bases de conocimiento (RAG) con índices locales SQLite/en memoria; programador y automatización por eventos MCP; módulos de navegador y uso de computadora marcados como parciales/experimentales |
| Portabilidad y privacidad | ZIP portable con `chatsy-data/`, almacén de credenciales scrypt + AES-256-GCM, sin telemetría, catálogos remotos con opt-in, español (México) por defecto entre 19 locales |
| Integridad del release | ZIP portable Windows x64 de **449,380,456 bytes**; SHA-256 `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`; SHA-512 `38f312f67a8e7b2575415db0cac4e72df0d0ff607be83157b770b99b800342c91ac97c7ebca0b2a50f3f9287fe17da6625f687f37d1592483f26d06319f69aa2`; archivos externos `SHA256SUMS-0.2.2.txt` y `SHA512SUMS-0.2.2.txt`; `SHA256SUMS.txt` interno con 1,400 entradas |

Verificación adicional registrada en [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md): integridad de `app.asar` (20,498 entries), 432 entradas de licencias, 4,555 archivos de texto empaquetados, 1,401 archivos históricos preservados y 1,400 hashes internos intactos en `dist/`.

## Capturas reales de la aplicación

Son capturas reales de ejecuciones de validación de CHATSY STUDIO (perfiles limpios/de prueba, sin datos personales). La procedencia, versiones de build y hashes SHA-256 están en [docs/assets/screenshots/README.md](docs/assets/screenshots/README.md).

| Bienvenida / onboarding (captura v0.2.1) | Espacio de trabajo principal (captura v0.2.2) |
|---|---|
| ![Pantalla de bienvenida](docs/assets/screenshots/01-welcome.png) | ![Espacio de trabajo principal](docs/assets/screenshots/02-main-workspace.png) |
| **Chat en español (México) con texto Unicode (captura v0.2.2)** | **Almacén de credenciales (captura v0.2.1)** |
| ![Chat con texto Unicode](docs/assets/screenshots/03-chat-es-mx.png) | ![Almacén de credenciales](docs/assets/screenshots/04-credential-vault.png) |

![Pantalla de consentimiento de catálogos remotos](docs/assets/screenshots/05-remote-catalog-consent.png)

*Nota: las capturas son evidencia sin edición; las capturas de mayor calidad para proveedores, Skills/MCP y conocimiento siguen pendientes de capturas reales proporcionadas por el propietario.*

## Inicio rápido (Windows x64 portable)

Guía completa: [QUICKSTART.es.md](QUICKSTART.es.md) · [English](QUICKSTART.md) · guía detallada [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md).

1. Obtén `CHATSY-STUDIO-0.2.2-win-x64-portable.zip` y sus archivos de checksums desde el canal oficial autorizado de CHATSY STUDIO (nunca de terceros).
2. Verifica SHA-256 y SHA-512 con `Get-FileHash` de PowerShell contra `SHA256SUMS-0.2.2.txt` / `SHA512SUMS-0.2.2.txt`.
3. Extrae **todo** el ZIP en una carpeta local escribible o unidad USB. No lo ejecutes desde dentro del ZIP ni en una carpeta de solo lectura.
4. Ejecuta `CHATSY STUDIO.exe`. Todos los datos persistentes se crean en `chatsy-data/` junto al ejecutable (se requieren al menos 64 MiB libres).
5. Para actualizar manualmente, sigue [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md): cierra la app, conserva `chatsy-data/`, extrae el ZIP nuevo en una carpeta nueva y vacía y copia `chatsy-data/`. **Nunca elimines `chatsy-data/`.**

Linux x64 **todavía no es compatible** — la validación (C-01) está pendiente; consulta [docs/user/linux.es.md](docs/user/linux.es.md) y [docs/user/linux.md](docs/user/linux.md). macOS y móvil están fuera del alcance de este repositorio de escritorio.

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
| [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md) · [docs/chatsy/MISSION_014_EXTRA.md](docs/chatsy/MISSION_014_EXTRA.md) | Contrato del Native Updater y preparación de la MISIÓN 014 |
| [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md) | Auditoría de inteligencia upstream (v2.2.9, PRs solicitados, hallazgos de seguridad) |
| [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md) · [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](docs/chatsy/REPOSITORY_REVAMP_NOVA.md) | Auditoría de workflows de GitHub e informe de renovación del repositorio |
| [docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) | Informe de inteligencia pre-release de MISIÓN 013-A (base histórica) |
| [docs/README.md](docs/README.md) | Índice de documentación (docs CHATSY, guías, release, assets, docs heredados) |
| [CHANGELOG.md](CHANGELOG.md) · [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md) | Historial de versiones y evidencia de release/validación v0.2.2 |
| [docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) · [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md) · [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) · [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md) | Identidad, evidencia de validación, alcance del almacén y notas de antivirus |

## Proveedores y modelos locales

Consulta [PROVIDERS.md](PROVIDERS.md) para la lista completa de los 71 presets del registro. Destacan OpenAI, Anthropic, Gemini, Vertex AI, Azure OpenAI, OpenRouter, SiliconFlow (endpoint global por defecto; preset regional SiliconFlow CN), DeepSeek, Groq, Mistral, xAI/Grok, GitHub Copilot, Amazon Bedrock, Hugging Face, ModelScope, Zhipu, Moonshot, Qianwen/DashScope, Doubao, MiniMax, NVIDIA, Together, Fireworks, Perplexity, Jina, VoyageAI, Cerebras, Poe, ComfyUI y gateways como Vercel AI Gateway, LiteLLM y New API. Las opciones locales/autoalojadas incluyen Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX y GPUStack; `llama.cpp` puede conectarse mediante un endpoint OpenAI-compatible. Los presets de agentes ACP incluyen Command Code y OpenCode Go. La validación aislada v0.2.2 devolvió 73 entradas en `GET /providers` porque incluye entradas sembradas/personalizadas/de runtime; el check de registro cuenta 71 presets (44 OpenAI-compatible). La validación en vivo con credenciales reales sigue pendiente para la mayoría.

## Resumen de seguridad y privacidad

- **Sin telemetría, sin subida remota de errores, sin Cherry Cloud/CherryAI, sin comprobaciones automáticas de actualización en modo portable** (`CHATSY_TELEMETRY_ENABLED = false`, `CHATSY_APP_UPDATES_ENABLED = false`). Los catálogos remotos están desactivados por defecto y requieren consentimiento explícito.
- **Almacén de credenciales:** scrypt (`N=32768, r=8, p=1`, límite de memoria 64 MiB) + AES-256-GCM; cifra credenciales explícitas y preferencias sensibles únicamente. **No** cifra conversaciones, adjuntos, notas, bases de conocimiento, respaldos generales ni toda la base SQLite. Ver [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- **Integridad del artefacto:** los artefactos Windows v0.2.2 no están firmados (`NotSigned`, A-02 pendiente); verifica siempre SHA-256/SHA-512 antes de ejecutar. Nunca desactives el antivirus; si Norton bloquea, detente y documéntalo como `BLOCKED` (ver [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md)).
- **Advertencia sobre logs:** los logs de archivo redactan nombres de claves sensibles, pero el enmascarado de credenciales en texto libre aún no está endurecido; la adaptación de seguridad está registrada como R-01 en [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md). Revisa los logs antes de compartirlos y evita adjuntar diagnósticos con secretos.
- **Reporte de vulnerabilidades:** no abras issues públicos. Sigue [SECURITY.es.md](SECURITY.es.md) / [SECURITY.md](SECURITY.md) (GitHub Security Advisories). Los riesgos residuales y auditorías están en [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).

## Desarrollo desde el código

Requisitos: **Node.js 26.15.0** (`.node-version`; engines `>=26.15.0 <27`) y **pnpm 12.6.0+sha512** (fijado en `package.json`). Ver [CONTRIBUTING.md](CONTRIBUTING.md).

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
pnpm docs:check
pnpm chatsy:artifacts:check
```

Compilación portable: `pnpm chatsy:portable:build` encadena `pnpm build` y el script del ZIP; la salida intermedia va a `.portable-build/` y no se deben sobrescribir los artefactos históricos de `dist/`. La suite completa `release-workflow` requiere `bash` (no disponible por defecto en Windows); no confundas fallos ambientales con regresiones de producto.

## Canales de release y roadmap

- **Hoy:** candidato consolidado v0.2.2, solo Windows x64 portable; **no publicado públicamente** y sin firma. Los workflows CI/CD (`chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`) están integrados localmente pero **no activos** hasta autorización del propietario y push remoto. Ver [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) y [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md).
- **Alcance congelado v1.0.0 (restante):** Native Updater, Validación SSD/USB, Profile Manager, Linux x64, Native Artifacts y Seguridad/estabilidad/auditoría final. No se añaden otras funciones a v1.0.0 sin autorización del propietario.
- **Backlog post-v1.0.0:** **CHATSY Intelligence Monitor — PRIORIDAD ALTA** (tokens de sesión/caché, distribución de contexto, cuotas por proveedor cuando estén disponibles, costos, velocidad de generación, estado Git, Skills/MCP/memoria/RAG, métricas de RAM/VRAM/modelos locales; solo métricas disponibles o estimaciones etiquetadas como tales) y **generación de video** (futuro). Ver [ROADMAP.md](ROADMAP.md).

## Vigilancia upstream

CHATSY STUDIO monitorea permanentemente [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio). Referencia registrada en [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md): Cherry Studio **2.2.8** (`c7f224673d6e9e1e56344232308daee827d8091b`). La auditoría 001 verificó independientemente la release oficial **v2.2.9** (`7ad25442d33eb358284edb2edba012f1143ef86c`), los cinco PRs solicitados y reportes recientes de seguridad/estabilidad; los hallazgos se clasifican en ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED en [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md). Ningún código upstream se fusiona automáticamente; siempre se evalúan branding, portabilidad, Native Updater, Profile Manager y compatibilidad Linux.

## Licencia y créditos

**AGPL-3.0-or-later** — ver [LICENSE](LICENSE) y [LICENSES.md](LICENSES.md). Basado en Cherry Studio 2.2.8; las atribuciones upstream y avisos de terceros se conservan en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), `LICENSE.electron.txt`, `LICENSES.chromium.html` (raíz del artefacto empaquetado), `resources/licenses/ui` y los archivos de licencia incluidos en `resources/app.asar` / `app.asar.unpacked`. Las marcas y logotipos de terceros pertenecen a sus dueños y se usan solo para identificación. CHATSY STUDIO no está afiliado ni respaldado por Cherry Studio, CherryHQ o CherryAI. La revisión legal formal (**N-07**) sigue pendiente.

Consulta [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Repositorio oficial: https://github.com/doc-haz/chatsy-studio
