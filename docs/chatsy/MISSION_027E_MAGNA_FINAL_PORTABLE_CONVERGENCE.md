# MISIÓN 027-E — CONVERGENCIA PORTABLE FINAL (CHATSY STUDIO v0.4.1)

**Responsable:** MAGNA  
**Fecha:** 2026-12-23  
**Versión base:** CHATSY STUDIO v0.4.1 (`3d3c215151c02d07b5932329e269809f747634af`, MISIÓN 027-C)  
**Referencia:** `docs/chatsy/MISSION_027D_EXTRA_FINAL_ACCEPTANCE.md` (SHA-256 `36e7b00c52a20a7ee32b21d6ab721434f70e61fca926cbf070a566ec4d463e08`)  
**Rama:** `mission027-functional-portable` (`C:\Azuara\Chatsy Studio-v040`)

---

## 1. DICTAMEN FINAL

**`FINAL PORTABLE CONVERGENCE READY`**

Los cuatro puntos solicitados por COMMAND (**PORTABLE-01**, **PORTABLE-02**, **HOME-01**, **HOME-02**) y la verificación puntual de portabilidad real (incluyendo traslado entre unidades **`C:\ → D:\`** con el ejecutable global `C:\Users\doc_haz\.local\bin\vibe-acp.exe` presente e intacto) fueron completados y validados sobre el artefacto definitivo.

---

## 2. ARTEFACTO FINAL Y TRAZABILIDAD

| Elemento | Valor |
| --- | --- |
| ZIP definitivo (027-E) | `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip` |
| Tamaño | **449,461,204 bytes** |
| SHA-256 | **`960e0e766ff7ae238b784f32f8b701652819fc81449fc8a84f9e6f845b8fd58d`** |
| SHA-512 | `1e8db7af9691b35cf10b226169ffc0878dcdda9135e4685c73b0e3639f34940df4ec66fa5b81c1e65b7c31c4d36fb1d155b8217da5a6ff628a0ff643ca5c1570` |
| Artefacto previo validado (preservado) | `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.validated-027c.zip` (449,461,561 bytes; SHA-256 `ceb5b6bfde6edc2df1b410327172f41dcd2fbc484494645e5af52479707a1b8b`) |
| Artefacto rechazado 027-B (preservado) | `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.rejected-027b.zip` (450,392,556 bytes; SHA-256 `5b2dadb690b852a61deb8caf9fdd4fc09f6f09f5a568d92c83ad30859e9a82d6`) |
| Commit base (027-C) | `3d3c215151c02d07b5932329e269809f747634af` |
| Commit final (027-E) | Registrado en `mission027-functional-portable` (`git log -1`) |
| Versión | `0.4.1 (stable)` — `CHATSY_APP_UPDATES_ENABLED=false` |

---

## 3. CORRECCIONES IMPLEMENTADAS

### PORTABLE-01 — Prioridad de herramientas portables

- `src/main/services/binaryManager/BinaryManager.ts`: en modo portable (`isPortableDeployment()`), `getToolSnapshots()` prioriza **`mise` → `portable-tools` → `portable-tools/uv/python` → `bundled` → `system` → `none`** para **todos** los agentes y herramientas compatibles (no solo Mistral Vibe).
- `src/main/ai/runtime/cli/installedCli.ts`: `selectInstallation()` prioriza `source === 'mise' || source === 'bundled'` antes de `source === 'system'` cuando `isPortableDeployment()` es `true`.
- `src/main/services/cliHost/LocalAgentInstallService.ts`: `performInstall()` en modo portable no reutiliza un binario `system` cuando se solicita instalar la variante portable.
- `src/renderer/pages/localAgents/components/LocalAgentDirectory.tsx`: etiquetas explícitas de origen:
  - `bundled` → Incluida (`settings.dependencies.source.bundled`)
  - `mise` (portable gestionado) → **`Portable`** (`local_agents.source.portable`)
  - `system` → **`Externo`** (`local_agents.source.external`)
  - Cuando existe un binario externo (`detection.source === 'system'`), ofrece el botón **`Instalar en portable`** (`[data-testid="local-agent-install-portable"]`). La elección explícita de un ejecutable externo permanece disponible mediante `executableOverride` o manteniendo activo el binario externo.
- No se elimina, renombra ni modifica ningún ejecutable global.

### PORTABLE-02 — Detección de Python gestionado

- `src/main/utils/portableUv.ts`: nuevo `probePortableManagedPython()` que inspecciona `portable-tools/uv/python/cpython-*` (y `pypy-*`) y devuelve `{ path, version }`.
- `src/main/services/binaryManager/BinaryManager.ts`: reporta `{ source: 'mise', path, version }` para `python` cuando existe instalación gestionada dentro de `portable-tools/uv/python/`.
- `src/renderer/components/dependencies/EnvironmentDependencies.tsx`: la sección **Herramientas portátiles** distingue claramente `Portable · vX.Y.Z`, `Externo` y `No instalado`, ocultando `Instalar localmente` cuando ya existe Python gestionado portable.

### HOME-01 — CHATSY HOME como proveedor ordinario

- `src/renderer/windows/main/onboarding/OnboardingPage.tsx`: eliminados el botón **`Conectar con CHATSY HOME`**, el import `House` y la constante `CHATSY_HOME_ONBOARDING_PROVIDER_ID`; la pantalla de bienvenida conserva únicamente **`Configurar proveedores de IA`** y **`Continuar sin configurar`**.
- `src/main/data/db/seeding/seeders/ChatsyHomeProviderSeeder.ts`: `isEnabled: false` para perfiles nuevos (mantiene `if (existing.length > 0) return`, preservando intactas las configuraciones y estado `isEnabled` de usuarios que actualicen desde versiones anteriores).

### HOME-02 — Identidad visual oficial de CHATSY HOME

- Reutilizado el recurso oficial existente en el repositorio: **`src/renderer/assets/images/chatsy-mark.png`** (C luminosa azul/violeta con cerebro central, 64×64, idéntico a `resources/chatsy-branding/generated/png/icon-64.png`). No se generó ningún logotipo nuevo.
- `src/renderer/components/ProviderAvatar.tsx`: `ProviderAvatarPrimitive` resuelve automáticamente `chatsy-mark.png` cuando `providerId === CHATSY_HOME_PROVIDER_ID` y no hay logotipo personalizado, cubriendo la lista de proveedores, cabecera de configuración y selectores de modelos (todos delegan en `ProviderAvatarPrimitive`).

---

## 4. VERIFICACIÓN PUNTUAL DE PORTABILIDAD REAL (6 PUNTOS DE COMMAND)

1. **¿Por qué apareció `AppData\Local\Temp\chatsy-m027e\app-clean`?**  
   Corresponde **exclusivamente** al directorio temporal aislado donde se extrajo el ZIP para la prueba (`$env:TEMP\chatsy-m027e\app-clean`). No existe ninguna ruta hardcodeada en el producto; toda resolución parte dinámicamente de `PORTABLE_PATHS.root`.
2. **Rutas absolutas completas comprobadas en la prueba:**
   - **En `C:\` (instalación inicial):**
     - Raíz portable: `C:\Users\doc_haz\AppData\Local\Temp\chatsy-m027e\app-clean`
     - `vibe-acp.exe` portable: `C:\Users\doc_haz\AppData\Local\Temp\chatsy-m027e\app-clean\chatsy-data\profile\Toolchain\mise\portable-tools\uv\bin\vibe-acp.exe`
     - Python gestionado: `C:\Users\doc_haz\AppData\Local\Temp\chatsy-m027e\app-clean\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none\python.exe`
   - **En `D:\` (traslado real entre unidades, copia de `C:\` eliminada):**
     - Raíz portable: `D:\chatsy-m027e-drive-test`
     - `vibe-acp.exe` portable: `D:\chatsy-m027e-drive-test\chatsy-data\profile\Toolchain\mise\portable-tools\uv\bin\vibe-acp.exe`
     - Python gestionado: `D:\chatsy-m027e-drive-test\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none\python.exe`
3. **Ubicación persistente de todos los agentes/runtimes gestionados:** `pathRegistry.ts` enruta `feature.binary.data` (`Toolchain\mise`), `portable-tools\{uv,npm}`, `uv\python` y `cherry.bin` estrictamente dentro de `PORTABLE_PATHS.root` (`<raíz>\chatsy-data\...` y `<raíz>\resources\...`).
4. **Traslado real entre unidades (`C:\ → D:\`) sin reinstalación:**
   - Copia de `C:\` eliminada (`OLD_C_EXISTS=False`).
   - Al arrancar desde `D:\chatsy-m027e-drive-test`, `PortableUv` reparó offline en **3 segundos** (`02:03:11 → 02:03:14`): `Repairing relocated portable uv tool using local cache` → `Repaired relocated portable uv tool`.
   - `pyvenv.cfg` actualizado a `D:\chatsy-m027e-drive-test\...\cpython-3.13.18-windows-x86_64-none`.
   - `vibe-acp.exe --version` en `D:\` (con `PATH=C:\Windows\System32;C:\Windows` y `VIBE_HOME` sintético): **`EXIT=0` → `vibe-acp 3.2.8`**.
5. **Etiqueta `Portable` basada en ubicación efectiva (para todos los agentes administrados):** en `BinaryManager.getToolSnapshots()`, `source: 'mise'` se emite únicamente para rutas verificadas dentro de `feature.binary.data`, `getPortableToolBinDirs()` o `getPortableUvDirs().python`; `source: 'bundled'` únicamente para `cherry.bin`; y `source: 'system'` únicamente para rutas fuera de las raíces de CHATSY (`probeSystem` excluye `app.root`, `cherry.bin` y `feature.binary.data`). Los overrides manuales (`executableOverride`) no se etiquetan como `Portable`.
6. **Integridad de herramientas globales:** `C:\Users\doc_haz\.local\bin\vibe-acp.exe` intacto antes y después, SHA-256 idéntico al registrado en 027-D:  
   `3d2773ad79bb9edb084b1e887ed5e91f232965856d6e843b9bc703da40276d22`.

---

## 5. VALIDACIÓN FÍSICA REAL EN `I:\` (`CHATSY_DRIVE`)

- **Unidad física identificada:** **`I:\` (`CHATSY_DRIVE`)** — Disk 5 **`Realtek RTL9210 NVME`** (`BusType: USB`, 476.94 GB, NTFS, 411.3 GB libres).
- **Estructura preservada intacta:** `00_CHATSY_STUDIO`, `01_WINDOWS`, `02_RECOVERY`, `03_BACKUP`, `04_PARTITIONS`, `05_DIAGNOSTICS`, `06_DRIVERS`, `07_AIR_MEDIC`, `08_DOCUMENTS` (ningún archivo existente fue modificado ni eliminado; sin formateo ni cambios de particiones).
- **Carpeta independiente de pruebas:** `I:\_MAGNA_M027E_PORTABLE_TEST` (eliminada al finalizar; `USB_TEST_DIR_REMOVED=True`).
- **Privilegios:** `RUNNING_AS_ADMIN=False` (usuario estándar, sin permisos administrativos ni instalaciones globales).
- **Ejecución e instalación directa desde `I:\` (`app-a`):**
  - Artefacto probado: `CHATSY-STUDIO-0.4.1-win-x64-portable.zip` (`960e0e766ff7ae238b784f32f8b701652819fc81449fc8a84f9e6f845b8fd58d`).
  - Clic en **`Instalar en portable`** (con `C:\Users\doc_haz\.local\bin\vibe-acp.exe` presente e intacto): ejecutó `I:\_MAGNA_M027E_PORTABLE_TEST\app-a\resources\app.asar.unpacked\resources\binaries\win32-x64\uv.exe`.
  - **`Mistral Vibe v3.2.8`** pasó inmediatamente a **`Portable`**:  
    `I:\_MAGNA_M027E_PORTABLE_TEST\app-a\chatsy-data\profile\Toolchain\mise\portable-tools\uv\bin\vibe-acp.exe` (`EXIT=0`, `vibe-acp 3.2.8`).
  - **`Python`** detectado como **`Portable · v3.13.18`**:  
    `I:\_MAGNA_M027E_PORTABLE_TEST\app-a\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none\python.exe` (`EXIT=0`, `Python 3.13.18`), sin botón duplicado de instalación.
  - **`uv / uvx`** detectado como **`Portable · v0.13.6`** (`I:\...\resources\binaries\win32-x64\uv.exe`).
  - **`Node.js / npm / npx`** identificado honestamente como **`Externo`** (`C:\Program Files\nodejs\node.exe`) con botón **`Instalar localmente`**.
  - `pyvenv.cfg` en `app-a`: `home = I:\_MAGNA_M027E_PORTABLE_TEST\app-a\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none`, `include-system-site-packages = false`.
- **Traslado dentro de `I:\` (`app-a → relocated\app-b`, `OLD_APP_A_EXISTS=False`):**
  - Al relanzar desde `I:\_MAGNA_M027E_PORTABLE_TEST\relocated\app-b`, `PortableUv` reparó offline automáticamente en **14 s** (`02:10:28 → 02:10:42`): `Repairing relocated portable uv tool using local cache` → `Repaired relocated portable uv tool`.
  - UI mostró **`Mistral Vibe v3.2.8 · Portable`** apuntando a `I:\_MAGNA_M027E_PORTABLE_TEST\relocated\app-b\chatsy-data\profi…\vibe-acp.exe`.
  - `pyvenv.cfg` en `relocated\app-b`: `home = I:\_MAGNA_M027E_PORTABLE_TEST\relocated\app-b\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none`.
  - `vibe-acp.exe --version` en `relocated\app-b` (`PATH` restringido `C:\Windows\System32;C:\Windows`, `VIBE_HOME` sintético): **`EXIT=0` → `vibe-acp 3.2.8`**.
  - `python.exe --version` en `relocated\app-b`: **`EXIT=0` → `Python 3.13.18`**.
- **Global intacto:** `C:\Users\doc_haz\.local\bin\vibe-acp.exe` SHA-256 = `3d2773ad79bb9edb084b1e887ed5e91f232965856d6e843b9bc703da40276d22` (sin cambios).
- **Evidencia física añadida en `docs/chatsy/evidence/mission-027e/`:**
  - `phys-01-before-install.png`, `phys-02-after-install.png`, `phys-03-tools-on-drive-I.png`, `phys-04-moved-app-b.png`
  - `phys-install.json`, `phys-moved.json`, `phys-pyvenv-app-a.txt`, `phys-pyvenv-app-b.txt`, `phys-vibe-app-a.txt`, `phys-vibe-app-b.txt`, `phys-app-log-highlights.txt`

---

## 6. EVIDENCIA Y PRUEBAS

### Evidencia en `docs/chatsy/evidence/mission-027e/`

- `01-onboarding-no-chatsy-home.png` — Bienvenida sin botón especial `CHATSY HOME`.
- `02-providers-chatsy-home-logo.png` — `CHATSY HOME` deshabilitado inicialmente (`aria-checked="false"`) con el logotipo oficial `chatsy-mark.png` (`64×64`, azul/violeta + cerebro central).
- `03-vibe-external-with-install-portable.png` — `Mistral Vibe v3.2.8` detectando el global como **`Externo`** con botón **`Instalar en portable`**.
- `04-vibe-portable-installed-priority.png` — Tras instalar, prioriza la ruta portable bajo `app-clean\chatsy-data\...\vibe-acp.exe`.
- `05-tools-python-managed-detected.png` — **`uv / uvx · Portable · v0.13.6`**, **`Python · Portable · v3.13.18`** (sin botón duplicado) y **`Node.js / npm / npx · Externo`** (con `Instalar localmente`).
- `06-vibe-restart-still-portable.png` — Captura intermedia durante instalación portable.
- `07-vibe-moved-drive-D-portable.png` — Ejecución desde **`D:\chatsy-m027e-drive-test\...\vibe-acp.exe`** tras traslado real `C:\ → D:\`.
- `verify-c-drive.json`, `verify-d-drive.json`, `pyvenv-after-install.txt`, `pyvenv-after-move.txt`, `uv-receipt-after-install.toml`, `uv-receipt-after-move.toml`, `vibe-version-before-move.txt`, `vibe-version-after-move.txt`, `app-log-highlights.txt`.

### Checks y pruebas ejecutadas

| Verificación | Resultado |
| --- | --- |
| `pnpm run chatsy:i18n:check` | EXIT 0 (7,991 renderer + 433 main) |
| `pnpm run typecheck:node` y `typecheck:web` | Ambos EXIT 0 |
| `mission004Seeding.test.ts` | 4/4 PASS (`isEnabled: false` en nuevo perfil, preserva ediciones previas) |
| `OnboardingPage.test.tsx`, `ProviderAvatar.test.tsx`, `EnvironmentDependencies.test.tsx` | PASS (189/189 en conjunto con los casos no ajustados) |
| `LocalAgentDirectory.test.tsx` | 85/85 PASS (tras actualizar aserción de etiqueta `'已安装'` → `'Portable'`) |
| `pnpm run chatsy:artifacts:check` sobre `960e0e76...` | EXIT 0 (20,519 entradas `app.asar`, 432 licencias, 14 marcadores prohibidos ausentes) |
| Traslado real `C:\ → D:\` + reparación offline | PASS (`EXIT=0`, `vibe-acp 3.2.8`, 3 s offline, global intacto) |

---

## 7. LIMITACIONES REALES Y PRESERVACIÓN

- **Firma Authenticode:** binario sin firma (`NotSigned`); la primera ejecución de un `.exe` recién extraído en Windows puede demorar por inspección en tiempo real del antivirus (Norton no fue modificado).
- **Badge `Cargando...` transitorio en capturas `04` y `07` (prueba `C:\ → D:\`):** Playwright tomó la captura inmediatamente tras aparecer la ruta portable, mientras el badge de conexión estaba en su verificación inicial; en la prueba física en `I:\` (`phys-02-after-install.png`, `phys-04-moved-app-b.png`) se observa el badge **`Portable`** definitivo.
- **No se probó:** VM Windows completamente limpia (sin runtimes globales) ni PC hospitalaria real. **Sí se probaron físicamente:** traslado real entre dos unidades (`C:\ → D:\`) y ejecución, instalación, traslado y reparación offline directamente sobre el NVMe USB físico **`I:\` (`CHATSY_DRIVE`)** sin permisos administrativos.
- **3 fallos ambientales `EPERM: symlink` en `LocalAgentInstallService.test.ts`:** preexistentes en Windows sin elevación (documentados desde 027-B).
- **Preservación confirmada:** `C:\Azuara\CHATSY Studio Portable`, Q17 (`6cbc1b04...`), `chatsy-development` (`b5393e94...`), ZIPs históricos (`0.2.0`..`0.4.0`, `rejected-027b`, `validated-027c`), `HKCU\Environment\Path`, `C:\Users\doc_haz\.local\bin\vibe-acp.exe`, `I:\` (`00_CHATSY_STUDIO`..`08_DOCUMENTS`) y Norton intactos. Sin push ni publicación.
