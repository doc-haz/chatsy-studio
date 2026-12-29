# CS-FINAL-003 — Guía Definitiva de Reconstrucción y Portabilidad

**Proyecto:** CHATSY STUDIO  
**Versión interna:** 0.4.1  
**Identidad de cierre:** CHATSY STUDIO 0.4.1 FINAL  
**Plataforma de release verificada:** Windows x64  
**Ámbito:** Recuperación, compilación, empaquetado, validación y mantenimiento sin depender de las carpetas locales del propietario

> Esta guía debe archivarse junto con el repositorio completo (incluido su historial Git), los lockfiles y las evidencias históricas. Ninguna ruta local de este documento es por sí sola un mecanismo de respaldo. Conserve el espejo remoto del repositorio y el ZIP final en almacenamiento de release antes de eliminar worktrees locales.

## 1. Arquitectura general

CHATSY STUDIO es una aplicación de escritorio Electron + React/TypeScript, independiente y portable, con código propio de CHATSY y dependencias upstream seleccionadas (base derivada de Cherry Studio, sin sincronización masiva ni PATCH ENGINE).

### 1.1 Procesos y capas

- **Main / Electron**: `src/main`. Servicios de aplicación: arranque, ventana(s), IPC, persistencia local, Vault, proveedores, TASTE, agentes WORK, terminal, notificaciones, MCP, system speech, impresión/PDF, actualización nativa y puentes a runtimes externos.
- **Preload**: `src/preload`. Puente seguro `window.api` (IPC tipado, dataApi, preferencias, ventanas, archivos, búsqueda nativa, etc.).
- **Renderer**: `src/renderer`. UI React, estados de aplicación, chat, WORK, ajustes, perfil portable, panel TASTE, Vault, proveedores/modelos, Pinturas, previsualizaciones, Rich UI, i18n (19 locales; es-MX predeterminado).
- **Shared**: `src/shared`. Tipos, esquemas Zod, contratos IPC, utilidades de proveedores, protocolo Rich UI, navegación, TASTE portability schemas y constantes compartidas.
- **Packages workspace**: `packages/`. Registro de proveedores (`packages/provider-registry`), UI compartida e iconos, runtime de agentes `agent-runtime-pi-durable`, plugins/extensiones y utilidades de build.
- **Native**: `native/`. `external-app` (lanza aplicaciones externas declaradas) y helpers de terminal (scope de procesos) compilados con node-gyp/MSVC en Windows.
- **Recursos**: `resources/`. Skills `SKILL.md`, agentes integrados, `code-cli-skills`, binarios portables (mise, bun, uv, rg, mingit), scripts de automatización, iconos, traducciones y documentación de producto.
- **Scripts**: `scripts/`. Validación postinstall, build de paquetes/runtimes, generación de catálogo de proveedores, i18n, verificación y `scripts/chatsy/build-portable-zip.mjs`.
- **Documentación**: `docs/`. Documentación de producto, guías portables, reportes de agentes (`docs/agent-reports/`) y notas técnicas.

### 1.2 Integración de proveedores

- Catálogo declarativo en `packages/provider-registry/data/providers.json`, modelos base y overrides en `provider-models.json`/`models.json`; proveedores propios en `packages/provider-registry/src/providers/` (incluye OpenRouter, OpenDesign, LOCAL AI, etc.).
- Resolución de modelos: metadatos del catálogo se combinan con overrides del proveedor; capacidades pueden ser declaradas por el proveedor, definidas en catálogo, inferidas por heurísticas compatibles o configuradas manualmente por el usuario. No se copian capacidades entre proveedores.
- Semilla de proveedores en `src/main/data/db/seeding/seeders/presetProviderSeeder.ts`; incluye deduplicación de OpenDesign personalizado por nombre/base URL y conserva OpenRouter/LOCAL AI.
- Credenciales se guardan cifradas a través del Credential Vault; las claves nunca deben incluirse en el repo, paquete o evidencias.

### 1.3 TASTE ENGINE

- Código principal: `src/main/features/taste/` (store cifrado v2/v3, motor, intenciones, autorizaciones exactas, operaciones deterministas, resolutor, compilador de contexto, tool `taste_memory`).
- UI: panel de Información personal (`TastePreferencesPanel`), administración de memorias/preferencias/candidatas y exportación/importación con contraseña de transferencia.
- Banderas por defecto **desactivadas**; el aprendizaje automático es opt-in.
- Política definitiva de tombstones CS-FINAL-002:
  - `content`: bloquea contenido y variantes normalizadas; permite contenido nuevo en la misma categoría.
  - `category`: bloqueo explícito de una categoría completa (p. ej. “nunca recuerdes mi residencia”); bloquea candidatas e importaciones antiguas de la categoría.
  - `legacy` (ausente): tombstones históricos de alcance indeterminado; conservan protección conservadora de slot.
- Almacenamiento: `{perfil portable}/chatsy-data/.../taste/taste.store.json` cifrado; no guarda texto plano ni contenido eliminado recuperable.

### 1.4 Credential Vault

- Servicio principal: `src/main/services/credentials/`, interfaz IPC `credential_vault.*`, UI `CredentialVaultPanel`/banner.
- Vault v2 con contraseña maestra, Recovery Key y `vault-settings.json`; bloqueo manual/automático; notificaciones globales vía `toast`/ToastViewport compartido.
- Archivos en el perfil: `Credentials/vault.json` y configuración del Vault; nunca se incluyen en el paquete ZIP.
- No modificar la arquitectura criptográfica salvo misión expresa con revisión de seguridad.

### 1.5 CHATSY WORK, ACP y CLI

- WORK usa agentes y runtimes (`src/main/ai/agentSession`, `packages/agent-runtime-pi-durable`, proveedores ACP/CLI). La conversación de chat estándar y WORK comparten contexto TASTE sin duplicar bloques.
- ACP/CLI externos (Claude Code, Codex, OpenCode, Command Code ACP, etc.) usan adaptadores/preajustes de `resources` y hosts instalados o toolchain portable cuando está disponible.
- Tool Gating controla exposición de herramientas por capacidades del modelo; `generate_image` se ofrece por defecto cuando hay modelo de Pinturas configurado, con opt-out explícito persistente.
- Notificaciones WORK: aprobaciones existentes + `ConversationNotificationService` suscrito a `AgentSessionRuntimeService.onTurnTerminal` para éxito/error; respeta preferencias de notificación y sonido de finalización.

### 1.6 Toolchain portable y skills

- Binarios portables propios en `resources/binaries/win32-x64/` (mise, bun, uv, rg, mingit y helpers); el toolchain de agentes se instala bajo el perfil portable, no requiere instalación global obligatoria.
- Skills empaquetadas:
  - `resources/skills/`: 6 globales (cherry-browser, cherry-computer, cherry-tool-guide, find-skills, office-transform, skill-creator).
  - `resources/builtin-agents/cherry-assistant/.claude/skills/`: 7 del agente integrado cherry-assistant.
  - `resources/code-cli-skills/`: 11 skills condicionales para hosts CLI.
- `office-transform` proporciona scripts de extracción/edición de DOCX/PDF/PPTX/XLSX; no es un motor generador y requiere Python/uv del toolchain. La generación documental sigue siendo responsabilidad del modelo/toolchain.
- `PrintService` exporta notas a PDF propio; correcciones CS-FINAL-002 ajustan ancho imprimible A4, ajuste de palabras, cabeceras de tabla y paginación.

## 2. Requisitos del entorno de reconstrucción

- **Sistema:** Windows 10/11 x64 (release verificada: Windows x64). Node y pnpm se usan para compilar; la app distribuida es portable.
- **Node:** `v26.15.1` (rango del proyecto `>=26.15.1 <27`). Se recomienda instalarlo por usuario (p. ej. fnm) sin instalación global obligatoria del producto.
- **pnpm:** `12.6.0` vía Corepack (`corepack pnpm --version`). Usar `pnpm-lock.yaml` con `--frozen-lockfile`.
- **Electron:** `45.8.2` (se obtiene por gestor de paquetes; no requiere instalación global).
- **Compilador nativo:** Visual Studio 2022 Build Tools con workload C++ y Windows SDK (MSVC/CLBuildTools) para `native/external-app`, `terminal-scope` y módulos nativos; Python compatible con node-gyp disponible para pnpm install.
- **Git:** para recuperar el repositorio completo y su historial.
- **Red:** sólo para instalar dependencias desde el lockfile y descargar binarios portables de toolchain/caché Electron durante la compilación. El producto final funciona offline; las funciones web requieren internet.
- **Seguridad:** nunca guardar credenciales, `.env` reales, Recovery Keys o perfiles del propietario en el repositorio, paquete o logs.

## 3. Reconstrucción desde archivo

1. Recuperar el repositorio remoto completo (incluyendo ramas/commits históricos y el commit funcional `028481282df7d4e824d3ef7e37741678c203eead` / baseline `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393`; el commit documental de higiene de empaquetado `28ba9d0761` solo modifica `docs/chatsy/NORTON_DETECTIONS.md`).
2. Verificar en un checkout limpio:
   ```powershell
   git rev-parse HEAD
   git status --short
   (Get-Content package.json -Raw | ConvertFrom-Json).version
   ```
   La versión debe ser `0.4.1`.
3. Restaurar dependencias con lockfile congelado:
   ```powershell
   corepack pnpm --version
   corepack pnpm install --frozen-lockfile
   ```
   Esto instala/compila también dependencias nativas del workspace; no usar instalaciones globales de herramientas del producto.
4. Si el entorno lo requiere por una instalación previa parcial, reconstruir módulos nativos siguiendo los scripts oficiales del repo (no comandos ad hoc ni reemplazo de dependencias):
   - Verificar `node_modules\electron\dist\electron.exe` y módulos nativos; en caso de fallo de Electron, ejecutar el script oficial de instalación/rebuild declarado en `package.json` (`rebuild:electron` / scripts de preparación nativa si están disponibles en el checkout).
   - `native/external-app` y `native/terminal-scope` se compilan durante el procedimiento oficial de build/empaquetado con MSVC.
5. No propagar `.context/verification/` al repositorio; es evidencia local ignorada por Git. Si se recupera de un archivo separado, colocarla de nuevo en `.context/verification/` solo para conservación/consulta, nunca como código fuente.

## 4. Compilación y empaquetado oficial

Desde la raíz del checkout limpio, con Node/pnpm en `PATH` y Build Tools disponibles:

```powershell
# Compilación oficial completa (typecheck + workspaces + main/preload/renderer)
corepack pnpm build

# Empaquetado portable oficial (incluye build, payload, checksums y aislamiento)
corepack pnpm chatsy:portable:build
```

El empaquetado oficial:

- Genera `dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip` como nombre base del script.
- Verifica versión `0.4.1`, compila, inspecciona artefactos, comprueba ausencia de 14 marcadores prohibidos, emite `dist\SHA256SUMS-0.4.1.txt` y `dist\SHA512SUMS-0.4.1.txt`.
- Para la release de cierre, el archivo se renombra a **`CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip`** y los sidecars SHA-256/SHA-512 se actualizan con ese nombre, sin cambiar el contenido binario ni la versión interna.
- No ejecutar `chatsy:portable:build` con secretos reales en el entorno ni con perfiles del propietario en la carpeta de trabajo.

El resultado verificado de CS-FINAL-003:

```text
CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip
Tamaño: 449,580,237 bytes
SHA-256: a183cbb2c302d682cf2115d74b4545eeda4966fc6f7703d888b8e6d5855ae4d9
SHA-512: f7d3905853669f0df5709ecac5bc01fb1fdfa714acc37ee895ce7b8250a606f8dee5e894659e313896cee50647dfdc619f197843c79411e7cd3e438fae082029
Payload interno: 1403/1403 archivos; SHA256SUMS.txt interno verificado
Ejecutable: 251,082,752 bytes
SHA-256 ejecutable: 457f3236a64df2e2bfc950970dc9e3f87686eb26beac56e81c14dc5a57f0d4a8
```

## 5. Validación del ejecutable y del paquete

1. Verificar hashes externos (PowerShell):
   ```powershell
   Get-FileHash .\CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip -Algorithm SHA256
   Get-FileHash .\CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip -Algorithm SHA512
   Get-Content .\SHA256SUMS-0.4.1.txt
   ```
2. Extraer en una carpeta independiente cuyos nombres contengan espacios (no dentro del repo de desarrollo; nunca sobre el portable diario).
3. Verificar el payload interno desde la raíz extraída:
   ```powershell
   Get-FileHash .\CHATSY STUDIO.exe -Algorithm SHA256
   # Verificar todas las líneas de .\SHA256SUMS.txt (relativas a la raíz extraída)
   ```
4. Arrancar `CHATSY STUDIO.exe` como usuario estándar (sin “Ejecutar como administrador”). La app debe abrir en español de México, mostrar onboarding/opcional privacidad, crear su perfil en `chatsy-data/` junto al ejecutable, mostrar Vault y TASTE con banderas desactivadas, y cargar proveedores del catálogo (OpenDesign, OpenRouter, LOCAL AI).
5. Cerrar la app y comprobar que no quedan procesos `CHATSY STUDIO.exe` del directorio extraído.

## 6. Portabilidad, perfil y respaldos

### 6.1 Estructura del paquete

El ZIP contiene un único directorio raíz implícito con el ejecutable, `resources/` (incluido `app.asar`, `app.asar.unpacked`, binarios portables, skills, documentos), `locales/`, DLLs de Electron, licencias y marcador `chatsy-portable.json`. No contiene perfil de usuario.

### 6.2 Estructura del perfil

Al arrancar, la app crea `chatsy-data/` junto al ejecutable (perfil portable). Incluye configuración (`config/`), base de datos/historial, `Data/Skills` (copia administrada de skills), `Credentials/vault.json` y settings del Vault, `taste/taste.store.json` cifrado, logs y cachés. Mantenga el perfil junto al ejecutable; es la fuente de persistencia portable.

### 6.3 Relocalización

Cierre la aplicación antes de mover la carpeta completa. Puede copiarse/moverse a otra ruta (incluida ruta con espacios) o unidad; las rutas se resuelven relativas a la raíz del ejecutable. Evite rutas que el sistema operativo borre automáticamente o unidades extraíbles desconectadas durante el uso.

### 6.4 Respaldo y restauración

- **Respaldo completo:** con la app cerrada, copiar toda la carpeta `chatsy-data/` (o la raíz portable completa si desea conservar ejecutable y perfil).
- **Credenciales/Vault:** conservar la Recovery Key fuera del perfil (offline); la contraseña maestra no se guarda en claro. No copiar perfiles con credenciales reales a ubicaciones públicas.
- **TASTE:** exportar el sobre cifrado con contraseña de transferencia si desea migrar/guardar una copia separada; las importaciones antiguas honran tombstones y bloqueos.
- **Restauración:** cerrar la app, restaurar `chatsy-data/` completo en la misma o nueva raíz portable y arrancar el ejecutable; conservar versión de ejecutable y perfil compatibles (Vault v2; no usar binarios anteriores que no entiendan el formato nuevo).
- **No copiar** `chatsy-data/` ni Recovery Keys dentro del paquete ZIP de distribución.

### 6.5 Limitaciones de plataforma

Windows x64 es la única plataforma con homologación completa y empaquetado verificado. Linux, macOS y Android no están completamente homologados; ACP/CLI externos dependen de que el host/CLI esté instalado y configurado. No prometer ejecución nativa en otras plataformas sin validación real.

## 7. Variables de entorno y ausencia de secretos

No se requieren variables con credenciales para compilar o empaquetar. Para pruebas aisladas pueden usarse rutas sintéticas/perfiles temporales; nunca definir claves reales en variables de entorno del proceso de build ni incluir `.env`. La configuración de proveedores se realiza en la UI y se guarda cifrada en el perfil portable.

## 8. Validación técnica de reconstrucción

Ejecutar al menos:

```powershell
corepack pnpm build
corepack pnpm exec vitest run --project main --project shared `
  src/main/features/taste `
  src/main/ipc/handlers/__tests__/taste.test.ts `
  src/main/ipc/handlers/__tests__/tasteMemory.test.ts `
  src/shared/data/types/__tests__/taste.test.ts `
  src/main/ai/agents/prompt/buildAgentPrompt.test.ts `
  src/main/ai/runtime/aiSdk/params/__tests__/assembleSystemPrompt.test.ts `
  src/main/ai/utils/__tests__/userProfileContext.test.ts `
  src/main/ai/runtime/piDurable/durablePrompt.tasteDedupe.test.ts
```

Referencia aprobada: TASTE 25 archivos/188 pruebas; Tool Gating 367/367; Vault 34/34; compilación oficial exit 0. Consulte `CS-FINAL-003_FINAL_VALIDATION_MATRIX.md` para la matriz completa y la reconciliación de conteos.

## 9. Solución de problemas conocidos

- **Errores de symlink EPERM en Windows en pruebas SkillService:** limitación del entorno sin privilegios/Developer Mode; no afecta al ejecutable portable. No ejecutar pruebas destructivas de enlaces en producción.
- **Pruebas de anuncios oficiales bajo mock de Electron:** la suite completa de `NotificationService.test.ts` mantiene fallos del bloque de anuncios oficiales en este entorno de pruebas; los casos específicos de WORK se ejecutan aparte y pasan.
- **Primer arranque lento:** antivirus/análisis de binarios puede retrasar el primer inicio tras extraer un ZIP grande; verificado con cierre y apertura correctos. Si se bloquea por política de seguridad, permitir el ejecutable en la ubicación elegida sin desactivar protecciones generales.
- **Build/empaquetado nativo falla:** verificar Visual Studio Build Tools 2022 (desarrollo de escritorio C++/Windows SDK), Node exacto `26.15.1`, pnpm `12.6.0`, que no se esté moviendo/renombrando el ZIP mientras el script lo escribe y que `dist` sea escribible. Borrar solo artefactos de build regenerables propios (`out`, `.portable-build`, `dist`) si es necesario y reintentar.
- **Caché de Electron/binarios portables:** permite reutilizar descargas; no hay instalación global obligatoria. Sin red, el build no puede descargar dependencias/binarios faltantes.
- **Antivirus/Norton:** los scripts de build/instalación legítimos pueden generar alertas por comportamiento de PowerShell; no desactivar protecciones globales ni incluir scripts ofuscados. Documentación empaquetada ya no contiene rutas locales del propietario.
- **CDP directo:** el `connectOverCDP` directo tiene limitación histórica de ventana oculta; use el transporte filtrado del harness homologado. No afecta al uso normal de la app.
