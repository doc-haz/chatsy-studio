# MISIÃ“N 027-E â€” ACEPTACIÃ“N FINAL INDEPENDIENTE (CHATSY STUDIO v0.4.1)

**Responsable:** EXTRA  
**Fecha:** 2026-12-23  
**Rama/commits del artefacto:** `mission027-functional-portable` / cÃ³digo `185304d732030e3529fa7f1f8d3a2a8215207b94` / evidencia `105c48fb375bc8e83649fc434a808e19eb38d499`  
**Referencias:** `docs/chatsy/MISSION_027E_MAGNA_FINAL_PORTABLE_CONVERGENCE.md` (SHA-256 `2da47296631e2a3e5ee45ebd3a16a21657c3321342defbb1dcb0a22790f3ce15`), `docs/chatsy/MISSION_027D_EXTRA_FINAL_ACCEPTANCE.md` (SHA-256 `36e7b00c52a20a7ee32b21d6ab721434f70e61fca926cbf070a566ec4d463e08`)

---

## 1. DICTAMEN FINAL

**`FINAL ACCEPTANCE APPROVED WITH MINOR LIMITATIONS`**

La convergencia 027-E se confirma de forma independiente sobre el artefacto definitivo: el ZIP coincide en tamaÃ±o y SHA-256, el worktree de MAGNA estÃ¡ limpio en el commit de evidencia, la prioridad portable es genÃ©rica en cÃ³digo y se observa en la UI para varios agentes, PORTABLE-02 (Python gestionado), HOME-01 y HOME-02 estÃ¡n corregidos, la reparaciÃ³n offline automÃ¡tica tras mover la aplicaciÃ³n funciona y, tras el traslado, se crea una **sesiÃ³n ACP funcional completa** (`initialize` + `session/new` + `session/close`) con un proveedor local sintÃ©tico, sin credenciales reales ni APIs comerciales. Se documentan limitaciones menores en la secciÃ³n 8, en particular que la instalaciÃ³n gestionada dentro del runtime portable solo estÃ¡ completamente validada para la receta `uv` (Mistral Vibe): en agentes `npm` el aprovisionamiento de Node/npm se omite cuando el host ya tiene Node externo, y las recetas `binary`/`script` no redirigen sus instalaciones al Ã¡rbol portable. Ninguna de estas limitaciones bloquea el uso diario verificado con Mistral Vibe en este host.

---

## 2. ARTEFACTO Y TRAZABILIDAD

| Elemento | Valor verificado |
|---|---|
| ZIP definitivo | `C:\Azuara\Chatsy Studio-v040\dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip` |
| TamaÃ±o | **449,461,204 bytes** |
| SHA-256 | **`960e0e766ff7ae238b784f32f8b701652819fc81449fc8a84f9e6f845b8fd58d`** |
| Fecha del ZIP | 2026-12-23T01:38:55.1201473-06:00 |
| Commit de cÃ³digo | `185304d732030e3529fa7f1f8d3a2a8215207b94` |
| Commit de evidencia / HEAD | `105c48fb375bc8e83649fc434a808e19eb38d499` |
| Worktree MAGNA | `git status --porcelain` vacÃ­o antes y despuÃ©s; rama `mission027-functional-portable` |
| Informe MAGNA 027-E | SHA-256 `2da47296631e2a3e5ee45ebd3a16a21657c3321342defbb1dcb0a22790f3ce15` |
| Informe EXTRA 027-D de referencia | SHA-256 `36e7b00c52a20a7ee32b21d6ab721434f70e61fca926cbf070a566ec4d463e08` |
| ExtracciÃ³n independiente | 7-Zip `Everything is Ok`: 1,404 archivos, 1,117,326,475 bytes expandidos; copias aisladas en `I:\_EXTRA_M027E_TEST\app-a` â†’ `app-b` (eliminadas al final) |
| InstalaciÃ³n del propietario / Q17 / Norton / credenciales reales / APIs comerciales | intactos; sin acceso a credenciales reales ni consumo de APIs comerciales |

Evidencia de trazabilidad: `evidence/mission-027e-extra/artifacts-and-provenance.txt`, `env-path-before.txt`, `env-path-after.txt`, `global-vibe-acp-before.txt`, `local-bin-before.txt`.

---

## 3. AISLAMIENTO, ALCANCE Y RESTRICCIONES

- **Copias aisladas nuevas** bajo `I:\_EXTRA_M027E_TEST\` extraÃ­das del ZIP definitivo. Se realizaron dos rondas fÃ­sicas sobre `I:\` (`CHATSY_DRIVE`, USB):
  - **Ronda 1:** extracciÃ³n `app-a`, instalaciÃ³n de Mistral Vibe desde la UI, traslado `app-a â†’ app-b`, reparaciÃ³n, ejecuciÃ³n directa y comprobaciÃ³n UI/ACP con perfil por defecto. Evidencia `phys-*`.
  - **Ronda 2 (revalidaciÃ³n final):** nueva extracciÃ³n `app-a`, instalaciÃ³n de Mistral Vibe, traslado `app-a â†’ app-b`, reparaciÃ³n, ejecuciÃ³n directa, **sesiÃ³n ACP funcional sintÃ©tica** y prueba de agente `npm` (Auggie CLI) para verificar el alcance Â«todos los agentes gestionadosÂ». Evidencia `recheck/r2-*`.
- **Lanzamiento normal:** `WorkingDirectory` = carpeta de la aplicaciÃ³n, `--remote-debugging-port=9410`, perfil sintÃ©tico; sin atajos de PATH de proceso ni datos del propietario. Transporte CDP filtrado con `docs/chatsy/cdp-tools/cdp-client.cjs` (`connectChatsyCDP`).
- **Sin cambios de cÃ³digo ni reconstrucciÃ³n:** no se modificÃ³ el Ã¡rbol de trabajo de MAGNA; el ZIP probado es el definitivo entregado por MAGNA/COMMAND. No hubo instalaciones globales, cambios de registro, ni acceso a la instalaciÃ³n del propietario `C:\Azuara\CHATSY Studio Portable`, Q17, Norton o credenciales reales.
- **Registro/PATH persistente:** `HKCU\Environment\Path` sin cambios: longitud 874, SHA-256 UTF-16 `e292b2aecad1068edb3414328eedf039b8f148b1468d2534ff0c480040c59e4f` antes y despuÃ©s.
- **Herramientas globales del host:** `C:\Users\doc_haz\.local\bin\vibe-acp.exe` (47,104 bytes) SHA-256 `3d2773ad79bb9edb084b1e887ed5e91f232965856d6e843b9bc703da40276d22` antes y despuÃ©s; listado de `.local\bin` y directorios `%LOCALAPPDATA%\Programs\ACP\agents` (`muse-1.5.1-Jf4rM8`, `opencode-2.6.5-pf3fI6`, `opencode-2.6.7-3XHzVz`) sin cambios.
- **Unidad `I:\`:** estructura existente `00_CHATSY_STUDIO` â€¦ `08_DOCUMENTS` y `CHATSY_PORTABILITY_TEST` verificada idÃ©ntica antes/despuÃ©s (conteos, bytes y mtimes; `I-drive-before.txt`, `I-drive-after.txt`, `I-drive-after-round2.txt`). Solo se creÃ³ y eliminÃ³ `I:\_EXTRA_M027E_TEST`; no se tocÃ³ ningÃºn dato existente.
- **Limpieza:** todos los procesos de las copias `app-a`/`app-b` se detuvieron por PID/ruta; port 9410 libre; `I:\_EXTRA_M027E_TEST` eliminado; sin procesos residuales de la misiÃ³n.

---

## 4. VALIDACIONES OBLIGATORIAS

| # | ValidaciÃ³n | Resultado | Evidencia principal |
|---|---|---|---|
| 1 | Integridad del ZIP, commits y trazabilidad MAGNA | **PASS** â€” tamaÃ±o y SHA-256 coinciden; HEAD de evidencia `105c48f`; worktree limpio; informe MAGNA y evidencia 027-E revisados | `artifacts-and-provenance.txt`, `MISSION_027E_MAGNA_FINAL_PORTABLE_CONVERGENCE.md` |
| 2 | ExtracciÃ³n e inicio normal desde carpeta aislada | **PASS** â€” extracciÃ³n 7-Zip correcta; inicio en `I:\`; onboarding es-MX sin botÃ³n `Conectar con CHATSY HOME`; UI operativa | `phys-baseline.json`, `phys-01-onboarding.png`, `recheck/r2-01-before-vibe-install.png` |
| 3 | PORTABLE-01: prioridad portable genÃ©rica en todos los agentes | **PASS (capa de prioridad/detecciÃ³n)** â€” `BinaryManager.getToolSnapshots()` y `installedCli.selectInstallation()` aplican el orden portable antes que system para todos los nombres; UI muestra `Externo` + botÃ³n `Instalar en portable` en Mistral Vibe, OpenCode, Muse Code, Hermes, Grok Build y Google Antigravity; al instalar Mistral Vibe pasa a `Portable` y se selecciona la ruta gestionada aunque exista el global | `phys-baseline.json`, `phys-03-vibe-external.png`, `r2-vibe-install.json`, `r2-03-vibe-installed.png`, diff `3d3c215..185304d` |
| 4 | Instalaciones gestionadas sin dependencias de herramientas externas (Mistral Vibe) | **PASS** â€” `uv.exe` empaquetado de la app; log `Installing local agent inside portable runtime`; Vibe y Python quedan dentro de `chatsy-data\profile\Toolchain\mise\portable-tools\uv`; `pyvenv.cfg` con `include-system-site-packages = false`; ejecuciÃ³n con `PATH=C:\Windows\System32;C:\Windows` y `VIBE_HOME` sintÃ©tico: `vibe-acp 3.2.8` (exit 0) y `Python 3.13.18` (exit 0) | `phys-install.json`, `r2-vibe-install.json`, `r2-moved.json`, `phys-pyvenv-after-move.txt`, `phys-uv-receipt-after-move.toml` |
| 5 | Alcance a **todos** los agentes gestionados (`npm`/binarios/script) | **PARCIAL / LIMITACIÃ“N** â€” ver Â§8.1â€“Â§8.2. La prioridad de detecciÃ³n es genÃ©rica, pero la instalaciÃ³n portable de un agente npm (Auggie CLI) entra en bucle de Â«Dependencia necesaria: npmÂ» porque `BinaryManager.installByName('node')` omite la instalaciÃ³n gestionada al existir Node externo (`Skipping managed install; tool already available from an external source`, `source=system`); no se creÃ³ `portable-tools\npm`. Recetas binarias/script no redirigen a la raÃ­z portable (revisiÃ³n de cÃ³digo; no ejecutadas para no alterar el host) | `recheck/r2-auggie-install.json`, `recheck/r2-auggie-runtime-click.json`, `recheck/r2-07-auggie-installing.png`, `recheck/r2-09-auggie-runtime-click.png`, `recheck/r2-10-auggie-runtime-after.png` |
| 6 | ReparaciÃ³n automÃ¡tica offline tras mover la aplicaciÃ³n | **PASS** â€” Ronda 1: `Repairing relocated portable uv tool using local cache` 02:24:46 â†’ `Repaired relocated portable uv tool` 02:24:59 (~13 s en USB). Ronda 2: 03:00:35 â†’ 03:00:47 (~12 s). `pyvenv.cfg`, `uv-receipt.toml` y marcador `.portable-root` actualizados a `app-b`; UI muestra `Portable` con la ruta movida | `phys-moved.json`, `phys-app-b.log`, `r2-moved.json`, `recheck/r2-app-b.log`, `recheck/round2-summary.txt` |
| 7 | SesiÃ³n ACP funcional despuÃ©s del traslado (no solo `--version`) | **PASS** â€” Ronda 2 sobre el binario movido de `app-b`: `initialize` (protocolVersion 1, agentInfo `@mistralai/mistral-vibe` / `Mistral Vibe` 3.2.8, `authMethods: []` con proveedor local) â†’ `session/new` con `sessionId` `698c0e34-be5c-4d9a-aaff-6de8fdc28c2a`, modos Ask/Accept Edits/Auto Approve, `configOptions` con modelo `local-mock` â†’ `session/close` correcto; `ok: true`. Sin credenciales reales ni llamada a APIs comerciales; proveedor sintÃ©tico `http://127.0.0.1:18799/v1` en `VIBE_HOME` aislado. Ronda 1 con perfil por defecto: `initialize` correcto y `session/new` devuelve `-32000 Sign in to Mistral to continue.` (puerta de autenticaciÃ³n esperada de `browser-auth`, no defecto); UI `Comprobar conexiÃ³n` â†’ `Conectado Â· v3.2.8` | `recheck/r2-acp-session-final-moved.json`, `phys-acp-session.json`, `phys-connection-check-final.json`, `phys-14-moved-connection-final.png` |
| 8 | PORTABLE-02: detecciÃ³n de Python gestionado | **PASS** â€” `probePortableManagedPython()` detecta `portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none\python.exe`; Herramientas muestra `Python Portable Â· v3.13.18` con ruta interna y sin botÃ³n duplicado; `uv / uvx Portable Â· v0.13.6`; `Node.js / npm / npx Externo` con botÃ³n `Instalar localmente` | `phys-tools-after.json`, `phys-08-tools-after-install.png`, `r2-moved.json`, `recheck/r2-05-tools-moved.png`, diff `3d3c215..185304d` |
| 9 | HOME-01: CHATSY HOME como proveedor ordinario | **PASS** â€” onboarding solo muestra `Configurar proveedores de IA` y `Continuar sin configurar` (sin `Conectar con CHATSY HOME`); en Proveedores el switch de CHATSY HOME inicia `aria-checked="false"`; el seeder mantiene `isEnabled: false` para perfiles nuevos y preserva filas existentes (`if (existing.length > 0) return`) | `phys-baseline.json`, `phys-01-onboarding.png`, `phys-02-providers-home.png`, `ChatsyHomeProviderSeeder.ts` |
| 10 | HOME-02: identidad visual oficial de CHATSY HOME | **PASS** â€” `ProviderAvatar` usa `chatsy-mark.png` reutilizado; en UI el avatar `img alt="CHATSY HOME"` carga 64Ã—64 (`chatsy-mark-7lwwLHQs.png`, `complete=true`, `naturalWidth=64`); hash del recurso coincide con `resources/chatsy-branding/generated/png/icon-64.png` (`e03452afâ€¦`) | `phys-baseline.json`, `phys-02-providers-home.png`, `ProviderAvatar.tsx`, hash de recursos |
| 11 | Tres fallos EPERM de symlink en tests | **PASS (ambientales, no regresiÃ³n)** â€” ejecuciÃ³n focalizada de `LocalAgentInstallService.test.ts` (Vitest `--project main`, `CI=1`): exit 1 con exactamente 3 fallos `EPERM: operation not permitted, symlink ...` en `@kilocode\cli\cli.js â†’ kilo` y `@github\copilot\index.js â†’ copilot`; archivo de test sin cambios en el diff 027-E (`LocalAgentInstallService.test.ts` no figura en `3d3c215..185304d`); clasificaciÃ³n coincide con 027-B Â§7 / 027-C Â§6.7 | `vitest-LocalAgentInstallService-027e.txt` |
| 12 | PreservaciÃ³n del host y limpieza | **PASS** â€” hashes/registro/PATH intactos; `vibe-acp.exe` global y agentes binarios globales sin cambios; `I:\` existente idÃ©ntico; `I:\_EXTRA_M027E_TEST` eliminado; sin procesos residuales; worktree MAGNA limpio | `env-path-before.txt`, `env-path-after.txt`, `global-vibe-acp-before.txt`, `host-global-binary-agents.txt`, `host-global-cherry-install-manifests.json`, `I-drive-before.txt`, `I-drive-after.txt`, `I-drive-after-round2.txt` |

---

## 5. DETALLE DE LA VALIDACIÃ“N ACP Y REPARACIÃ“N TRAS TRASLADO

### 5.1 ReparaciÃ³n offline automÃ¡tica

- **Ronda 1 (`app-a â†’ app-b` en `I:\`):** al lanzar `app-b`, el log de `PortableUv` registrÃ³:
  - `2026-12-23 02:24:46` â€” `Repairing relocated portable uv tool using local cache` (`requirement: "mistral-vibe"`, `tool: "mistral-vibe"`).
  - `2026-12-23 02:24:59` â€” `Repaired relocated portable uv tool` (~13 s en unidad USB).
- **Ronda 2 (revalidaciÃ³n final):**
  - `2026-12-23 03:00:35` â€” `Repairing relocated portable uv tool using local cache`.
  - `2026-12-23 03:00:47` â€” `Repaired relocated portable uv tool` (~12 s).
- En ambas rondas, `pyvenv.cfg` quedÃ³ apuntando a `...\app-b\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none`, `uv-receipt.toml` con entrypoints `I:/_EXTRA_M027E_TEST/app-b/.../uv/bin/*.exe` y `.portable-root` a la nueva raÃ­z. La UI mostrÃ³ `Mistral Vibe v3.2.8 â€¦ Portable` con la ruta de `app-b`, sin botÃ³n de instalaciÃ³n externa.
- La reparaciÃ³n se realiza desde la cachÃ© local dentro de la propia carpeta portable (`--offline --managed-python` en el cÃ³digo de `portableUv.ts` ya revisado en el diff), sin reinstalar desde red ni usar Python global.

### 5.2 SesiÃ³n ACP funcional (Ronda 2, artefacto definitivo movido)

Se ejecutÃ³ un cliente JSON-RPC ACP (newline-delimited JSON por stdio) contra:

`I:\_EXTRA_M027E_TEST\app-b\chatsy-data\profile\Toolchain\mise\portable-tools\uv\bin\vibe-acp.exe`

- Entorno: `PATH=C:\Windows\System32;C:\Windows`, `VIBE_HOME` sintÃ©tico aislado bajo `%TEMP%\opencode\mission027e\r2-acp-work\vibe-home`; sin credenciales reales.
- ConfiguraciÃ³n sintÃ©tica en `VIBE_HOME\config.toml`:
  - `active_model = "local-mock"`
  - `[[providers]] name="local-mock", api_base="http://127.0.0.1:18799/v1", api_key_env_var=""`
  - `[[models]] name="mock-model", provider="local-mock", alias="local-mock"`
- Resultado (`recheck/r2-acp-session-final-moved.json`):
  - `initialize`: `protocolVersion: 1`, `agentInfo: { name: "@mistralai/mistral-vibe", title: "Mistral Vibe", version: "3.2.8" }`, `authMethods: []` (el proveedor local no requiere autenticaciÃ³n).
  - `session/new`: devuelve `session.sessionId = "698c0e34-be5c-4d9a-aaff-6de8fdc28c2a"`, `modes` (`ask`, `accept-edits`, `auto-approve`), `configOptions` (modelo `local-mock`, thinking levels, modo) y notificaciÃ³n `usage_update`.
  - `session/close`: respuesta correcta; `ok: true`; `finishedAt: 2026-12-23T09:01:30.504Z`; `stderr: ""`.
- **Ronda 1 (perfil sintÃ©tico sin proveedor configurado):** `initialize` tambiÃ©n correcto; `session/new` devolviÃ³ `-32000 Sign in to Mistral to continue.` con `authMethods: [browser-auth]`; es la puerta de autenticaciÃ³n esperada de Mistral, no un fallo de transporte ni de la instalaciÃ³n portable. La UI `Comprobar conexiÃ³n` en `app-b` mostrÃ³ `Conectado Â· v3.2.8` (`phys-connection-check-final.json`, `phys-14-moved-connection-final.png`).
- No se contactÃ³ ningÃºn endpoint comercial para crear la sesiÃ³n; el proveedor `local-mock` es local y no se realizÃ³ ninguna llamada de modelo.

---

## 6. PORTABLE-01, PORTABLE-02, HOME-01 Y HOME-02 â€” REVISIÃ“N DEL DIFF

Diff revisado: `git diff 3d3c215151c02d07b5932329e269809f747634af 185304d732030e3529fa7f1f8d3a2a8215207b94` (31 archivos en `src/`; los cambios de cÃ³digo son los declarados por MAGNA).

- **PORTABLE-01:**
  - `BinaryManager.getToolSnapshots()` calcula `managedAvailability` y, cuando `isPortableDeployment()` es true, devuelve `managedAvailability` antes de `system` para todos los nombres (`mise` / `portable-tools` / `portable-tools/uv/python` / `bundled` â†’ `system` â†’ `none`).
  - `installedCli.selectInstallation()` prefiere `source === 'mise' || source === 'bundled'` sobre `system` en modo portable, para todos los presets.
  - `LocalAgentInstallService.performInstall()` no reutiliza una instalaciÃ³n `system` en modo portable (`!(isPortableDeployment() && existing.source === 'system')`).
  - `LocalAgentDirectory.tsx` muestra `Externo` (`system`), `Portable` (`mise`) e `Incluida` (`bundled`) y ofrece `Instalar en portable` cuando detecta `system`.
  - Evidencia directa en UI: `phys-baseline.json` registra 6 agentes externos con `installPortableVisible: true` y ruta del host; `r2-vibe-install.json` registra el cambio de `C:\Users\doc_haz\.local\bin\vibe-acp.exe` a `I:\...\app-a\...\uv\bin\vibe-acp.exe` tras la instalaciÃ³n; `r2-moved.json` confirma la ruta `app-b` tras el traslado.
- **PORTABLE-02:**
  - `probePortableManagedPython()` inspecciona `portable-tools/uv/python/` y devuelve `{ path, version }`; `BinaryManager` lo usa para emitir `source: 'mise'` en `python` y evitar `Instalar localmente` cuando ya existe Python gestionado; `EnvironmentDependencies` muestra `Portable Â· vX.Y.Z`.
  - Evidencia: `phys-tools-after.json` (Python Portable v3.13.18, ruta interna, sin botÃ³n), `r2-moved.json` (tras mover: `Python Portable Â· v3.13.18`, `uv / uvx Portable Â· v0.13.6`, `Node.js / npm / npx Externo` con botÃ³n), `phys-08-tools-after-install.png`, `recheck/r2-05-tools-moved.png`.
- **HOME-01:**
  - `OnboardingPage.tsx`: eliminados el botÃ³n `Conectar con CHATSY HOME`, import `House` y constante `CHATSY_HOME_ONBOARDING_PROVIDER_ID`.
  - `ChatsyHomeProviderSeeder.ts`: `isEnabled: false` para perfiles nuevos; conserva `if (existing.length > 0) return` para no sobrescribir configuraciones existentes.
  - Evidencia: `phys-baseline.json` (`hasConnectChatsyHome: false`, botones de onboarding), `phys-01-onboarding.png`, `phys-02-providers-home.png` (switch `aria-checked="false"`).
- **HOME-02:**
  - `ProviderAvatar.tsx` resuelve `chatsy-mark.png` para `CHATSY_HOME_PROVIDER_ID`; no se generÃ³ un logo nuevo.
  - Evidencia: `phys-baseline.json` con `<img alt="CHATSY HOME" src="...chatsy-mark-7lwwLHQs.png">` cargado 64Ã—64 (`naturalWidth=64`); hash del recurso idÃ©ntico a `icon-64.png` (`e03452afâ€¦`); `phys-02-providers-home.png`.

---

## 7. PRUEBAS Y COMANDOS EJECUTADOS (RESUMEN)

| Prueba | Resultado |
|---|---|
| `Get-FileHash` / tamaÃ±o del ZIP definitivo | 449,461,204 bytes; SHA-256 `960e0e76â€¦b8fd58d` â€” PASS |
| `git rev-parse HEAD` / `git status --porcelain` en `C:\Azuara\Chatsy Studio-v040` | `105c48fbâ€¦` / vacÃ­o â€” PASS |
| ExtracciÃ³n 7-Zip del ZIP definitivo | `Everything is Ok` (1,404 archivos) â€” PASS |
| InstalaciÃ³n UI de Mistral Vibe en `app-a` (Ronda 1 / Ronda 2) | 71.5 s / 31.9 s; ruta portable; log `Installing local agent inside portable runtime` â€” PASS |
| Traslado `app-a â†’ app-b` + reparaciÃ³n offline (Ronda 1 / Ronda 2) | 13 s / 12 s; `pyvenv.cfg`/`uv-receipt.toml` actualizados; UI Portable â€” PASS |
| EjecuciÃ³n directa tras mover: `vibe-acp.exe --version` y `python.exe --version` | `vibe-acp 3.2.8` (exit 0) / `Python 3.13.18` (exit 0), `PATH` restringido â€” PASS |
| Prueba ACP tras mover con proveedor local sintÃ©tico | `initialize` + `session/new` + `session/close` con `sessionId`; `ok: true` â€” PASS |
| `Comprobar conexiÃ³n` en UI tras mover (Ronda 1) | `Conectado Â· v3.2.8` â€” PASS |
| Vitest focalizado `LocalAgentInstallService.test.ts` (`CI=1`, `--project main`) | 3 fallos exclusivamente `EPERM: symlink` (ambientales; archivo sin cambios) â€” PASS (clasificaciÃ³n) |
| Prueba de agente npm `Auggie CLI` (Ronda 2) | DiÃ¡logo `Dependencia necesaria: npm`; `Instalar npm localmente` repite el diÃ¡logo tras 6 s; log `Skipping managed install; tool already available from an external source` (`node`, `source=system`); `portable-tools\npm` no creado â€” LIMITACIÃ“N Â§8.1 |
| Comprobaciones de preservaciÃ³n | `vibe-acp.exe` global sin cambios; `.local\bin` y `ACP\agents` sin cambios; HKCU Path sin cambios; `I:\` existente idÃ©ntico; test folder eliminado; worktree limpio â€” PASS |

No se repitieron innecesariamente las pruebas completas de Vault, catÃ¡logo, migraciÃ³n v0.4.0â†’v0.4.1, banner, Doctor ni identidad ya validadas en 027-D; la revisiÃ³n de 027-E se centrÃ³ en las correcciones y validaciones solicitadas.

---

## 8. LIMITACIONES Y OBSERVACIONES MENORES

1. **InstalaciÃ³n portable de agentes `npm` en hosts con Node externo (limitaciÃ³n funcional no bloqueante para Mistral Vibe):** en la Ronda 2, al pulsar `Instalar` en Auggie CLI (receta `npm`, mÃ¡quina limpia de perfil), la app respondiÃ³ con el diÃ¡logo `Dependencia necesaria: npm â€” Auggie CLI requiere npm. CHATSY STUDIO puede instalarlo dentro de su carpeta portable sin modificar Windows.` Al pulsar `Instalar npm localmente`, se invocÃ³ `binary.install_tool { name: 'node' }` â†’ `BinaryManager.installByName()` registrÃ³ `Skipping managed install; tool already available from an external source` (`name: "node"`, `source: "system"`) porque el host tiene `Node.js` externo en `C:\Program Files\nodejs\node.exe`; el diÃ¡logo reapareciÃ³ a los ~6 s y no se creÃ³ `chatsy-data\profile\Toolchain\mise\portable-tools\npm`. La causa estÃ¡ en la combinaciÃ³n de `BinaryManager.installByNameImpl()` (omite la instalaciÃ³n gestionada cuando `status === 'absent'` y `source === 'bundled' | 'system'`) con `LocalAgentInstallService.installPackagePortable()` (exige `node`/`npm` gestionados en `getBinarySearchDirs()`); en modo portable, `getToolSnapshots()` devuelve `source: 'system'` para `node` mientras no exista copia gestionada. Evidencia: `recheck/r2-auggie-install.json`, `recheck/r2-auggie-runtime-click.json`, `recheck/r2-07-auggie-installing.png`, `recheck/r2-09-auggie-runtime-click.png`, `recheck/r2-10-auggie-runtime-after.png`, `recheck/r2-app-b.log`. No se modificÃ³ el host ni se instalÃ³ nada; los agentes externos ya presentes siguen disponibles como `Externo`. Se recomienda corregir este flujo en una iteraciÃ³n futura (no se ampliÃ³ el alcance en esta misiÃ³n).
2. **Recetas `binary`/`script` no redirigidas al Ã¡rbol portable (revisiÃ³n de cÃ³digo):** `LocalAgentInstallService.performInstall()` solo usa `installPackagePortable()` para `recipe.manager` `uv`/`npm`. Para `binary`, `installBinaryAgent()` escribe en `application.getPath('feature.acp.agents')` (`%LOCALAPPDATA%\Programs\ACP\agents`) y en `application.getPath('external.acp.bin')` (`%USERPROFILE%\.local\bin`), rutas del host no redirigidas por `PORTABLE_PATHS`; para `script` se ejecuta el instalador con el entorno del shell sin redirecciÃ³n portable. Por tanto, el botÃ³n `Instalar en portable` de agentes como OpenCode/Muse Code (binarios) o Hermes/Kiro (script) no garantiza una instalaciÃ³n gestionada dentro de la carpeta portable (en un host con wrappers `.cmd` existentes podrÃ­a fallar o modificar rutas globales). No se ejecutaron estas instalaciones para preservar las herramientas globales del host; la prioridad de detecciÃ³n/selecciÃ³n sÃ­ es genÃ©rica. Evidencia de cÃ³digo: `src/main/services/cliHost/LocalAgentInstallService.ts`, `installBinary.ts`, `uninstall.ts`, `pathRegistry.ts`; evidencia UI de detecciÃ³n externa en `phys-baseline.json`.
3. **Etiqueta de versiÃ³n de Python tras el traslado (observaciÃ³n cosmÃ©tica aislada):** en la Ronda 1, tras el traslado, la UI mostrÃ³ `Python Portable` sin `Â· v3.13.18` porque el directorio efectivo era `cpython-3.13-windows-x86_64-none` (el regex de `probePortableManagedPython()` exige `x.y.z`); `python.exe --version` siguiÃ³ devolviendo `Python 3.13.18`. En la Ronda 2 no se reprodujo: la UI mostrÃ³ `Python Portable Â· v3.13.18` con `cpython-3.13.18-windows-x86_64-none`. No afecta la funcionalidad.
4. **AutenticaciÃ³n de Mistral Vibe:** con el perfil por defecto y sin credenciales, `session/new` requiere iniciar sesiÃ³n (`browser-auth`); es el comportamiento esperado y no un defecto. La sesiÃ³n funcional se validÃ³ con un proveedor local sintÃ©tico sin credenciales ni APIs comerciales.
5. **Firma Authenticode y pruebas no repetidas:** el binario sigue sin firma (`NotSigned`) y no se repitieron Norton/VM limpia/equipos adicionales; se mantiene la limitaciÃ³n heredada de 027-D. No se repitieron las suites completas de Vault/migraciÃ³n/catÃ¡logo/banner/Doctor de 027-D.

---

## 9. RECOMENDACIÃ“N

Se recomienda el **uso personal de CHATSY STUDIO v0.4.1** desde el ZIP definitivo (`960e0e76â€¦b8fd58d`) con la advertencia de las limitaciones Â§8.1â€“Â§8.2: Mistral Vibe y su runtime portable funcionan de extremo a extremo (instalaciÃ³n, reparaciÃ³n offline tras traslado, ejecuciÃ³n directa y sesiÃ³n ACP funcional), y la prioridad portable se aplica de forma genÃ©rica; en cambio, la instalaciÃ³n gestionada dentro de la carpeta portable de agentes con receta `npm`/binaria/script no estÃ¡ completa en este host con Node externo y no debe considerarse un reemplazo portable de esas herramientas externas hasta una correcciÃ³n posterior. No se requiere ninguna otra correcciÃ³n bloqueante para aprobar la versiÃ³n en uso personal con Mistral Vibe.

---

## 10. EVIDENCIA

- Directorio: `docs/chatsy/evidence/mission-027e-extra/` â€” **57 archivos de evidencia** (3,118,274 bytes) mÃ¡s el manifiesto `SHA256SUMS.txt`.
- Manifiesto de hashes: `docs/chatsy/evidence/mission-027e-extra/SHA256SUMS.txt` â€” SHA-256 del manifiesto: `3ab8dd9add126db26c453bebd541171b0d9edac0b22dce77b45398004a820492`.
- Capturas principales Ronda 1: `phys-01-onboarding.png`, `phys-02-providers-home.png`, `phys-03-vibe-external.png`, `phys-04-tools-before.png`, `phys-05-before-install.png`, `phys-06-installing.png`, `phys-07-after-install.png`, `phys-08-tools-after-install.png`, `phys-09-moved-app-b.png`, `phys-10-tools-moved.png`, `phys-11-moved-after-repair.png`, `phys-12-tools-moved-after-repair.png`, `phys-13-moved-connection-check.png`, `phys-14-moved-connection-final.png`.
- Capturas/JSON principales Ronda 2: `recheck/r2-01-before-vibe-install.png`, `recheck/r2-03-vibe-installed.png`, `recheck/r2-04-vibe-moved-after-repair.png`, `recheck/r2-05-tools-moved.png`, `recheck/r2-acp-session-final-moved.json`, `recheck/r2-vibe-install.json`, `recheck/r2-moved.json`, `recheck/r2-app-b.log`, `recheck/round2-summary.txt`; limitaciÃ³n npm: `recheck/r2-06-auggie-before.png` â€¦ `recheck/r2-10-auggie-runtime-after.png`, `recheck/r2-auggie-install.json`, `recheck/r2-auggie-runtime-click.json`.
- JSON/logs de soporte: `phys-baseline.json`, `phys-install.json`, `phys-tools-after.json`, `phys-moved.json`, `phys-after-repair-ui.json`, `phys-acp-session.json`, `phys-connection-check-final.json`, `phys-app-b.log`, `vitest-LocalAgentInstallService-027e.txt`, `artifacts-and-provenance.txt`, `I-drive-before.txt`, `I-drive-after.txt`, `I-drive-after-round2.txt`, `env-path-before.txt`, `env-path-after.txt`, `global-vibe-acp-before.txt`, `host-global-binary-agents.txt`, `host-global-cherry-install-manifests.json`.
- Hash del informe: registrado en el sidecar `docs/chatsy/MISSION_027E_EXTRA_INDEPENDENT_FINAL_ACCEPTANCE.md.sha256.txt` (SHA-256 calculado sobre este archivo tras su redacciÃ³n final).
