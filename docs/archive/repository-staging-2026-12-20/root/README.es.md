<p align="center">
  <img src="docs/assets/icon-256.png" alt="CHATSY STUDIO" width="128" height="128" />
</p>

<h1 align="center">CHATSY STUDIO</h1>

<p align="center"><strong>Tu IA. Tus datos. Tu libertad.</strong></p>

<p align="center">Estación de trabajo de IA local-first · ALWAYS PORTABLE · Independiente de proveedor · Privacidad primero</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="QUICKSTART.md">Inicio rápido</a> ·
  <a href="FEATURES.md">Funcionalidades</a> ·
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="CHANGELOG.md">Historial de cambios</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg" alt="Licencia: AGPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/status-pre--release%20%2F%20internal%20candidate-orange.svg" alt="Estado: pre-release / candidato interno" />
  <img src="https://img.shields.io/badge/platform-Windows%20x64%20portable-0078D6.svg" alt="Plataforma: Windows x64 portable" />
  <img src="https://img.shields.io/badge/platform-Linux%20x64%20(validation%20pending)-lightgrey.svg" alt="Plataforma: Linux x64 con validación pendiente" />
  <img src="https://img.shields.io/badge/version-0.2.2-blue.svg" alt="Versión 0.2.2" />
</p>

> **Estado: pre-release / candidato interno — no es una release pública.**
> Esta documentación describe la línea candidata v0.2.2 «ALWAYS PORTABLE». La evidencia de release y
> los checksums del paquete se registran en
> [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md) y
> [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md); no trates el candidato como
> una distribución pública.
>
> La distribución oficial Windows x64 es un ZIP portable autocontenido. Los artefactos Windows x64
> están actualmente **sin firma (Authenticode NotSigned)**; verifica SHA-256/SHA-512 antes de
> ejecutarlos. La validación en vivo con credenciales reales de proveedores, la validación en
> VM/segunda PC, la validación en USB físico y la validación de Linux x64 siguen pendientes.
> Consulta [SECURITY.md](SECURITY.md) y [ROADMAP.md](ROADMAP.md).

## ¿Qué es CHATSY STUDIO?

CHATSY STUDIO es una estación de trabajo de inteligencia artificial local-first, distribuida de
forma independiente y derivada de Cherry Studio 2.2.8 (referencia upstream:
<https://github.com/CherryHQ/cherry-studio>; atribución conservada). Se distribuye bajo la licencia
**AGPL-3.0-or-later** y **no está afiliada ni respaldada por Cherry Studio, CherryHQ o CherryAI**.

Reúne modelos de IA remotos y locales en un solo espacio de escritorio, mantiene los datos
persistentes dentro de la carpeta portable, evita la telemetría y el enrutamiento comercial
silencioso, y conserva la licencia y los avisos de terceros del upstream.

## Principios del producto

Son principios de diseño. [docs/PRINCIPLES.md](docs/PRINCIPLES.md) separa los principios de las
funcionalidades verificadas y de los objetivos futuros.

- **ALWAYS PORTABLE:** la distribución oficial Windows x64 es un ZIP portable autocontenido; todos
  los datos persistentes viven en `chatsy-data/` junto al ejecutable (sin instalador, sin Registro
  de Windows, sin permisos de administrador y sin actualizaciones automáticas).
- **ALWAYS YOURS / LOCAL FIRST / PRIVACY FIRST:** el núcleo arranca y funciona sin conexión, la
  telemetría está desactivada, Cherry Cloud/CherryAI están deshabilitados, los catálogos remotos
  están desactivados por defecto y requieren consentimiento explícito, y las credenciales se
  protegen con un almacén cifrado cuyo alcance está documentado.
- **MULTI-MODEL / NO VENDOR LOCK-IN:** más de 70 proveedores preconfigurados (44 compatibles con
  OpenAI en el corte del 2026-12-20), proveedores personalizados, proveedores locales (Ollama,
  LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX, GPUStack y llama.cpp mediante endpoints
  compatibles con OpenAI) y agentes ACP Command Code / OpenCode. Sin fallbacks comerciales
  silenciosos.
- **NO MANDATORY SUBSCRIPTIONS:** no se requiere cuenta ni suscripción de CHATSY; usa tus propias
  claves de API o modelos locales.
- **ALWAYS UPDATED:** es un objetivo de diseño. **Las actualizaciones automáticas no están
  disponibles hoy** (`CHATSY_APP_UPDATES_ENABLED = false`). La vía soportada es la actualización
  portable manual verificada con hashes; el Native Updater está pendiente para v1.0.0.

## Distribución (Windows x64)

La distribución oficial Windows x64 es un ZIP portable autocontenido. Los nombres de los activos
usan la versión que se publique:

| Activo | Notas |
|---|---|
| `CHATSY-STUDIO-<versión>-win-x64-portable.zip` | ZIP portable autocontenido (`win-unpacked` + `chatsy-portable.json`); sin instalador NSIS ni autoextraíble |
| `SHA256SUMS-<versión>.txt` | Checksum SHA-256 externo del ZIP |
| `SHA512SUMS-<versión>.txt` | Checksum SHA-512 externo del ZIP |
| `SHA256SUMS.txt` | Manifiesto SHA-256 interno dentro de la carpeta extraída |

1. Obtén el ZIP y los dos archivos de checksums desde la misma fuente oficial de distribución.
2. Verifica SHA-256/SHA-512 antes de extraer (`Get-FileHash` en Windows).
3. Extrae **todo** el contenido en una carpeta local escribible o unidad USB. No ejecutes desde
   dentro del ZIP.
4. Ejecuta `CHATSY STUDIO.exe`. En el primer arranque la aplicación crea `chatsy-data/` junto al
   ejecutable.

Las instrucciones detalladas, verificación, actualización segura, respaldos y recuperación están en
[QUICKSTART.md](QUICKSTART.md), [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md)
y [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md).

**Linux x64 todavía no tiene soporte declarado.** Los objetivos AppImage/deb/rpm están configurados
en la configuración de build, TAR.GZ está propuesto y la validación real en Linux x64 (C-01) sigue
pendiente. Consulta [docs/user/linux.es.md](docs/user/linux.es.md) y
[docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md). macOS y
móvil quedan fuera del alcance de este repositorio de escritorio.

## Funcionalidades y estado

Consulta [FEATURES.md](FEATURES.md) para la matriz completa de capacidades, etiquetadas
**verificado / parcial / experimental / pendiente**. Aspectos destacados del corte verificado en
código (la validación en vivo con credenciales reales sigue pendiente donde se indica):

- Chat multi-modelo con streaming, herramientas, razonamiento, manejo de contexto y adjuntos.
- Registro de proveedores remotos y locales, proveedores personalizados y agentes ACP locales.
- Asistentes con importación/exportación JSON, incluidos CHATSY Assistant, CHATSY Doctor y CHATSY Support.
- Agent Skills, servidores MCP, bases de conocimiento (RAG con `sqlite-vec` + BM25), tareas programadas.
- Navegador y computer-use (parcial/experimental; requieren aprobaciones).
- Herramientas de documentos, traducción e imágenes heredadas del upstream (parcial; ver matriz).
- Almacén de credenciales cifrado (AES-256-GCM + scrypt) y arquitectura ALWAYS PORTABLE.
- Native Updater, Profile Manager, soporte Linux x64 y Native Artifacts publicados están **pendientes**.
- Cherry Flash **no está integrado**; la generación de video y el CHATSY Intelligence Monitor son
  elementos del **backlog post-v1.0.0**, no funcionalidades actuales.

## Documentación

| Documento | Propósito |
|---|---|
| [QUICKSTART.md](QUICKSTART.md) | Verificar, extraer y ejecutar el portable Windows; estado de Linux |
| [FEATURES.md](FEATURES.md) | Matriz de funcionalidades con estado honesto |
| [ROADMAP.md](ROADMAP.md) | Alcance congelado de v1.0.0 y backlog post-v1.0.0 |
| [docs/PRINCIPLES.md](docs/PRINCIPLES.md) | Principios de diseño vs funcionalidades verificadas vs objetivos futuros |
| [SECURITY.md](SECURITY.md) | Reporte de vulnerabilidades, versiones soportadas y límites de seguridad |
| [PRIVACY.md](PRIVACY.md) | Política de privacidad (español) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Flujo de desarrollo, checks y reglas de contribución |
| [LICENSES.md](LICENSES.md) | Mapa de licencias y atribuciones de terceros |
| [CHANGELOG.md](CHANGELOG.md) | Historial de versiones |
| [docs/VISUAL_IDENTITY.md](docs/VISUAL_IDENTITY.md) | Reglas de identidad visual oficial y estructura de assets del README |
| [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) | Publicación, checksums, firma, canales y manifiestos de actualización |
| [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md) | Política permanente de vigilancia upstream y clasificación ADOPT/ADAPT/DEFER/REJECT |
| [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md) | Versión/commit upstream de referencia y bitácora de vigilancia |
| [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md) | Guía de usuario Windows portable (español; [English](docs/user/windows-portable.md)) |
| [docs/user/linux.es.md](docs/user/linux.es.md) | Estado de Linux x64 y guía prevista de distribución (validación pendiente) |
| [docs/chatsy/](docs/chatsy/) | Auditorías internas, arquitectura portable, vault, registros de validación |
| [docs/planning/](docs/planning/) | Informes de inteligencia pre-release y planificación |

## Desarrollo (desde código fuente)

Requisitos: Node **26.15.0** (ver `.node-version`, `engines: >=26.15.0 <27`) y pnpm **12.6.0**
(fijado en `packageManager`).

```bash
corepack enable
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
```

Compilar el paquete portable Windows y verificar la salida preparada:

```bash
pnpm chatsy:portable:build
node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked
```

La suite `release-workflow` requiere `bash`; ejecuta la suite completa de pruebas en un entorno con
bash disponible (el borrador de CI usa Ubuntu). Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para la
lista completa de checks, el modelo de ramas y los requisitos de commit. No agregues credenciales,
tokens ni perfiles personales al repositorio.

## Seguridad y privacidad

- **No abras issues públicos para vulnerabilidades.** Sigue [SECURITY.md](SECURITY.md) y usa el
  canal privado de GitHub Security Advisories.
- El almacén cifrado protege credenciales de proveedores y preferencias sensibles explícitas.
  **No** cifra conversaciones, adjuntos, notas, bases de conocimiento ni toda la base SQLite.
  Consulta [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- Sin telemetría, sin actualizaciones automáticas y catálogos remotos con consentimiento explícito.
  Detalle en [PRIVACY.md](PRIVACY.md) y [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).
- **Norton:** la detección `IDP.HELU.PSD11` del antiguo SFX portable 0.1.2 está documentada en
  [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md). Si un antivirus bloquea el
  ZIP o el ejecutable, detente, no desactives la protección y reporta el caso como `BLOCKED`.

## Upstream y estado del repositorio

- Referencia upstream: **Cherry Studio 2.2.8**, tag `v2.2.8`, commit
  `c7f224673d6e9e1e56344232308daee827d8091b` (ver [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md)).
- CHATSY STUDIO vigila releases, tags, commits y avisos de seguridad del upstream mediante
  [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md). El código upstream nunca se fusiona
  automáticamente; cada cambio requiere auditoría, clasificación y autorización del propietario.
- La renovación del repositorio GitHub (documentación EN/ES, plantillas y borradores de CI/CD) está
  preparada fuera del repositorio activo y espera autorización del propietario antes de integrarse;
  ver [ROADMAP.md](ROADMAP.md).

## Licencia y atribución

**AGPL-3.0-or-later** — ver [LICENSE](LICENSE). CHATSY STUDIO es una distribución derivada basada en
Cherry Studio 2.2.8. Las atribuciones upstream y las licencias de terceros se conservan en
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [LICENSES.md](LICENSES.md), los archivos
`LICENSE.electron.txt` y `LICENSES.chromium.html` incluidos en el paquete, y los archivos de
licencia dentro de `resources/app.asar`. CHATSY STUDIO no está afiliado ni respaldado por Cherry
Studio, CherryHQ o CherryAI.
