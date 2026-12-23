# MISIÓN 027-C — CONVERGENCIA FUNCIONAL (CHATSY STUDIO v0.4.1)

**Responsable:** MAGNA  
**Fecha:** 2026-12-23  
**Versión base:** CHATSY STUDIO v0.4.1 (`e722e948cadfc7d7e0357472a733e55c3630d0d2`, MISIÓN 027)  
**Referencia obligatoria:** `docs/chatsy/MISSION_027B_EXTRA_FUNCTIONAL_ACCEPTANCE.md` (SHA-256 verificado: `9a3b2495ec5eff8b832e8502787138d7ff1dd51840abcadb80e5615d159236ba`)  
**Rama:** `mission027-functional-portable` (`C:\Azuara\Chatsy Studio-v040`)

---

## 1. DICTAMEN FINAL

**`FUNCTIONAL CONVERGENCE READY WITH MINOR LIMITATIONS`**

Los defectos bloqueantes y de experiencia de usuario reproducidos por EXTRA en la MISIÓN 027-B (FIX-01 a FIX-06) fueron corregidos, compilados y validados sobre el artefacto definitivo. Las limitaciones menores restantes se documentan con total transparencia en la sección 6.

---

## 2. ARTEFACTOS Y TRAZABILIDAD

| Elemento | Detalle |
| --- | --- |
| Artefacto definitivo | `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip` |
| Tamaño definitivo | **449,461,561 bytes** |
| SHA-256 definitivo | `ceb5b6bfde6edc2df1b410327172f41dcd2fbc484494645e5af52479707a1b8b` |
| SHA-512 definitivo | `9c083f34f5e53aafb9449a68d2be43227437d580ec50e2c8d1dca587792366ba54527a79ba50daca1024f3123d6e63c90d0f67747a9f53a0af03b16d1c86cc82` |
| Checksums | `dist/SHA256SUMS-0.4.1.txt`, `dist/SHA512SUMS-0.4.1.txt` |
| Artefacto anterior rechazado (preservado) | `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.rejected-027b.zip` (450,392,556 bytes; SHA-256 `5b2dadb690b852a61deb8caf9fdd4fc09f6f09f5a568d92c83ad30859e9a82d6`) |
| Checksum anterior (preservado) | `dist/SHA256SUMS-0.4.1.rejected-027b.txt` |
| Commit base (027) | `e722e948cadfc7d7e0357472a733e55c3630d0d2` |
| Commit final (027-C) | Registrado al cierre de `mission027-functional-portable` (`git log -1`) |
| Actualizador nativo | `CHATSY_APP_UPDATES_ENABLED=false` |

### Preservación confirmada

- Instalación personal del propietario (`C:\Azuara\CHATSY Studio Portable`): intacta.
- Q17 (`C:\Azuara\Chatsy Studio-mission022`): `6cbc1b04092eb3f19850348011edbe2239e80b07` intacto.
- `chatsy-development` (`C:\Azuara\Chatsy Studio`): `b5393e94f113d7643b8a83b161b0a46783b868a8` intacto.
- `HKCU\Environment\Path`: restaurado byte a byte (`ExpandString`, 874 chars) tras la prueba inicial que filtró el registro; las pruebas posteriores no modificaron el registro.
- Norton, APIs comerciales y configuración global de Windows: intactos. Sin push ni publicación.

---

## 3. RESULTADOS POR FIX (FIX-01 A FIX-06)

### FIX-01 — Resolución de herramientas portátiles (`commandResolver.ts`)

- **Causa:** `filterWindowsCommandCandidates()` descartaba ejecutables dentro de `process.cwd()`, bloqueando `uv.exe` y `mise.exe` empaquetados al lanzar `CHATSY STUDIO.exe` desde su propia carpeta.
- **Solución:** excepción explícita y acotada únicamente a las raíces gestionadas (`application.getPath('cherry.bin')` y `application.getPath('feature.binary.data')`), manteniendo intacta la protección contra ejecutables arbitrarios en directorios de trabajo.
- **Prueba real (`cwd = app`):** el log de la app muestra `Installing local agent inside portable runtime` usando `...\resources\app.asar.unpacked\resources\binaries\win32-x64\uv.exe`, sin ningún `Skipping potentially malicious executable in current directory`.

### FIX-02 — Mistral Vibe portable, Python gestionado, detección y traslado

- **Hallazgos adicionales descubiertos en prueba real:**
  1. `uv.exe` 0.13.6 falló inicialmente con `invalid peer certificate: UnknownIssuer` al descargar Python gestionado bajo el almacén TLS de Windows → corregido con **`UV_SYSTEM_CERTS=true`** (reemplaza la variable deprecada `UV_NATIVE_TLS`).
  2. `uv.exe` eligió por defecto `cpython-3.15.2`, que carece de *wheels* precompiladas en Windows para `tree-sitter==0.26.0` y `pyyaml==6.0.3`, intentando compilar con MSVC → corregido fijando **`UV_PYTHON=3.13`** junto con **`UV_MANAGED_PYTHON=1`**.
- **Solución implementada:**
  - `src/main/utils/binaryEnv.ts`: `getPortableUvEnv()` define `UV_MANAGED_PYTHON=1`, `UV_PYTHON=3.13` y `UV_SYSTEM_CERTS=true`, manteniendo `UV_TOOL_DIR`, `UV_TOOL_BIN_DIR`, `UV_CACHE_DIR`, `UV_PYTHON_INSTALL_DIR` y `XDG_*` dentro de `chatsy-data\profile\Toolchain\mise\portable-tools\uv\`.
  - `src/main/services/binaryManager/BinaryManager.ts`: `probePortableTools()` sondea `portable-tools/{uv,npm}/bin` en modo portable y reporta disponibilidad gestionada (`source: 'mise'`).
  - `src/main/utils/portableUv.ts`: nuevo módulo compacto (`recordPortableUvRoot`, `repairPortableUvToolsIfRelocated`, `findPortableUvOwnerTool`). Tras detectar que la carpeta portable cambió de ruta (marcador `.portable-root`, `pyvenv.cfg` o `uv-receipt.toml`), actualiza `pyvenv.cfg` y ejecuta `uv tool install --force --reinstall --offline --managed-python <req>` desde la caché local, regenerando trampolines Windows sin acceso a red.
  - Invocado automáticamente en `detectLocalAgents()` y `LocalAgentInstallService.detect()`, más soporte de desinstalación portable en `LocalAgentInstallService.removalAction()`.
- **Prueba real sobre el ZIP definitivo (`ceb5b6bf...`):**
  - Instalación con `uv.exe` empaquetado (`UV_MANAGED_PYTHON=1`, `UV_PYTHON=3.13`, `UV_SYSTEM_CERTS=true`): **`UV_INSTALL_EXIT=0`** (99 paquetes con *wheels* precompiladas, cero compilación C).
  - `pyvenv.cfg` tras instalar: `home = ...\app\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none`, `include-system-site-packages = false`.
  - `vibe-acp.exe --version` antes de mover: **`EXIT=0` → `vibe-acp 3.2.8`**.
  - En prueba controlada previa (`task-755`), mover el venv sin reparar reprodujo exactamente `error: uv trampoline failed to canonicalize script path` (`EXIT=1`), y la reparación offline lo dejó operativo en < 1 s.
  - Tras mover **`app → app-moved`** y arrancar `CHATSY STUDIO.exe` (`cwd = app-moved`), CHATSY registró automáticamente:
    - `Repairing relocated portable uv tool using local cache` (`00:16:48`)
    - `Repaired relocated portable uv tool` (`00:16:51`, **3 segundos, 100% offline desde caché local**)
  - `pyvenv.cfg` tras mover: `home = ...\app-moved\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13-windows-x86_64-none`.
  - `vibe-acp.exe --version` tras mover (con `PATH` restringido `C:\Windows\System32;C:\Windows` y `VIBE_HOME` sintético): **`EXIT=0` → `vibe-acp 3.2.8`**.

### FIX-03 — Instalación local desde la interfaz

- `FIXED_CATALOG` en `BinaryManager.ts` incluye ahora `python` (`python@3.12`) y `node` (`node@22`).
- `EnvironmentDependencies.tsx` (`Configuración → Herramientas → Herramientas locales`) muestra la sección **Herramientas portátiles** con `uv / uvx`, `Python` y `Node.js / npm / npx`, la ruta real `chatsy-data\profile\Toolchain\mise\portable-tools\`, distinción clara entre instalación portable (`source === 'mise' || 'bundled'`) y binarios externos del sistema (mostrando **`Instalar localmente`** si solo existen externamente). Evidencia: `06-tools-portable-runtimes.png`.
- `LocalAgentDirectory.tsx`: sustituye el error rojo `missing_runtime` por la tarjeta **Dependencia necesaria: {{manager}}** con botón **`Instalar {{manager}} localmente`** (reutiliza `binary.install_tool` y relanza automáticamente la instalación del agente) y `Cancelar`.

### FIX-04 — Banner del Vault en flujo y sin solapamientos

- `CredentialVaultBanner` movido fuera de `MainApp.tsx` e integrado en flujo dentro de `AppShell.tsx` (`position: static`, entre barra de pestañas y `<main>`), con sincronización instantánea vía evento `chatsy:credential-vault-status-changed` (sin esperar 15 s).
- Medición DOM real sobre el ZIP definitivo (`ceb5b6bf...`):
  - `workbench`: `overlapCount: 0`, `bannerPosition: "static"`
  - `settings-general`: `overlapCount: 0`, `bannerPosition: "static"`
  - `settings-providers`: `overlapCount: 0`, `bannerPosition: "static"`
  - `settings-vibe`: `overlapCount: 0`, `bannerPosition: "static"`
  - `vibe-restart`: `overlapCount: 0`, `bannerPosition: "static"`
- Evidencia: `01-workbench-banner-inflow.png`, `03-general-tray-and-banner.png`, `04-providers-banner-inflow.png`, `07-vibe-before-install-no-overlap.png`, `vibe-restart.png`.

### FIX-05 — Catálogo de asistentes restaurado en `es-MX`

- Eliminado el retorno anticipado `if (normalized.startsWith('es')) return []` en `useAssistantCatalogPresets.ts`.
- Restaurados los 780 presets de `agents-en.json` con UI/búsqueda/filtrado en español (`Buscar asistentes…`) y mapa de traducción `SPANISH_GROUP_LABELS` para las 33 categorías en `AssistantLibraryDialog.tsx`.
- Verificado en CDP: `hasProductManager: true`, `searchTranslatorHits: true`. Evidencia: `02-assistant-catalog-es-mx.png`.

### FIX-06 — Identidad residual y traducción de bandeja del sistema

- `MobileAppShowcase.tsx`: reemplazadas las imágenes heredadas `mobile-chat.webp`, `mobile-agent.webp` y `mobile-image.webp` por una tarjeta neutral de conexión local/LAN/VPN de **CHATSY STUDIO** (sin texto `"Chat With Cherry Studio"`, sin avatar de cereza, sin anunciar apps móviles inexistentes). Reducción adicional del ZIP: ~931 KB.
- Verificado en CDP: `hasNeutralPreview: true`, `hasCherryStudioText: false`, `hasLegacyWebp: false`. Evidencia: `05-device-connections-neutral.png`.
- `es-mx.json` y `es-es.json`: `settings.tray.show` corregido de `"Mostrar bandera del sistema"` a **`"Mostrar icono en la bandeja del sistema"`** (`hasBandera: false`, `hasBandeja: true`). Evidencia: `03-general-tray-and-banner.png`.

---

## 4. REGISTRO DE PRUEBAS

### Estáticas y unitarias

| Prueba | Resultado |
| --- | --- |
| `pnpm run chatsy:i18n:check` | EXIT 0 (7,986 renderer + 433 main) |
| `pnpm run chatsy:version:check` | EXIT 0 (`0.4.1 (stable)`) |
| `pnpm run chatsy:providers:check` | EXIT 0 (70 proveedores) |
| `pnpm run chatsy:branding:check` | EXIT 0 (46 assets, 19 recursos) |
| `pnpm run typecheck:node` y `typecheck:web` | Ambos EXIT 0 |
| `commandResolver.windows.test.ts` | 14/14 PASS |
| `binaryEnv.test.ts` | 10/10 PASS |
| `credentialVaultService.test.ts` | 2/2 PASS |
| `useAssistantCatalogPresets.test.ts` | 5/5 PASS |
| `GeneralSettings.test.tsx` | 41/41 PASS |
| `EnvironmentDependencies.test.tsx` | 70/70 PASS |
| `LocalAgentDirectory.test.tsx` | 85/85 PASS |
| `pnpm run chatsy:artifacts:check` sobre `ceb5b6bf...` | EXIT 0 (20,518 entradas `app.asar`, 432 licencias, 14 marcadores prohibidos ausentes) |

### Aceptación sobre el artefacto definitivo (`ceb5b6bf...`)

- `task-765` (cero modificación del registro de Windows):
  - `uv.exe` empaquetado instaló `mistral-vibe 3.2.8` con Python gestionado `3.13.18` (`EXIT=0`).
  - `vibe-acp.exe --version` antes de mover: `EXIT=0` (`vibe-acp 3.2.8`).
  - Arranque CDP (`cwd = app`, `PATH` restringido) validó FIX-01, FIX-03, FIX-04 (0 solapamientos en las 5 vistas), FIX-05 y FIX-06.
  - Traslado `app → app-moved`: CHATSY reparó automáticamente `pyvenv.cfg` + trampolín offline en 3 s (`PortableUv`).
  - `vibe-acp.exe --version` después de mover (`PATH` restringido): `EXIT=0` (`vibe-acp 3.2.8`).

---

## 5. EVIDENCIA EN `docs/chatsy/evidence/mission-027c/`

- `01-workbench-banner-inflow.png`
- `02-assistant-catalog-es-mx.png`
- `03-general-tray-and-banner.png`
- `04-providers-banner-inflow.png`
- `05-device-connections-neutral.png`
- `06-tools-portable-runtimes.png`
- `07-vibe-before-install-no-overlap.png`
- `vibe-restart.png`
- `m027c-full.json`, `vibe-restart.json`
- `pyvenv-after-install.txt`, `pyvenv-after-move.txt`
- `uv-receipt-after-install.toml`, `uv-receipt-after-move.toml`
- `vibe-version-before-move.txt`, `vibe-version-after-move.txt`
- `uv-install-output.txt`, `app-log-highlights.txt`

---

## 6. LIMITACIONES MENORES DOCUMENTADAS

1. **Prioridad de `system` frente a `portable` en hosts con `vibe-acp` global:** en el equipo de desarrollo, cuando no se altera `HKCU\Environment\Path`, `BinaryManager.getToolSnapshots()` sigue priorizando `system[name]` (`C:\Users\doc_haz\.local\bin\vibe-acp.exe`) sobre `portable[name]`. En un equipo sin `vibe-acp` global (o con `HKCU` filtrado, como verificó `task-717`), CHATSY utiliza y muestra la instalación portable.
2. **Instalación interactiva por clic en `missing_runtime` card (`LocalAgentDirectory.tsx`):** en la prueba final `cwd = app` el `uv.exe` empaquetado ya resuelve correctamente (no dispara `missing_runtime`), por lo que la tarjeta se cubrió por lógica y tests/typecheck; se mantiene como respaldo si faltase el runtime gestionado.
3. **Prompts/nombres individuales de los 780 asistentes:** se restauró el catálogo completo de upstream (`agents-en.json`) con búsqueda, filtrado y categorías en español (`AssistantLibraryDialog`); la traducción individual de las 780 descripciones/prompts queda pendiente para una etapa posterior.
4. **Actualización `updates/state.json` en prueba sintética mínima:** al sembrar un `updates/state.json` sin `schemaVersion`/metadatos firmados, `UpdaterPrebootGate` falló cerrado (`state-schema-invalid`) como protección esperada anti-replay; la migración completa de datos `0.4.0 → 0.4.1` ya fue verificada como PASS en `MISSION_027B_EXTRA_FUNCTIONAL_ACCEPTANCE.md` §5.
5. **Re-render durante reparación en `task-765` paso `moved`:** durante los 3 s en que `PortableUv` reparó offline el entorno movido, Playwright perdió la referencia del elemento DOM al reordenarse la lista (`Element is not attached to the DOM`); la reparación quedó confirmada en log (`Repaired relocated portable uv tool`), `pyvenv.cfg` y `vibe-acp.exe --version` (`EXIT=0`).
6. **Pruebas físicas no realizadas:** no se probó en VM Windows limpia, USB físico, cambio real de letra de unidad ni PC hospitalaria; el binario continúa sin firma Authenticode (`NotSigned`).
7. **3 fallos ambientales `EPERM: symlink` en `LocalAgentInstallService.test.ts`:** preexistentes en Windows sin elevación (documentados en 027-B §7; no se alteraron políticas de Windows).
