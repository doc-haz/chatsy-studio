# MISSION 027-B — Aceptación funcional extra de CHATSY STUDIO v0.4.1

**Fecha:** 2026-12-22 (hora local del entorno de aceptación)
**Alcance:** aceptación funcional independiente del artefacto portable v0.4.1 en copias aisladas con datos sintéticos; sin modificar código de producción, sin rebuild y sin tocar la instalación del propietario, el worktree de MAGNA ni Q17.

## Veredicto

**FUNCTIONAL ACCEPTANCE RETURN TO MAGNA**

Motivo: la ruta ALWAYS PORTABLE de Mistral Vibe (`uv`) no completa una instalación utilizable desde la UI en ninguno de los dos escenarios probados: con el directorio de trabajo normal del ejecutable falla por `missing_runtime`; con un directorio de trabajo neutro descarga e instala los archivos dentro de la carpeta portable, pero la app no detecta el binario ni tras reiniciar/mover, y el ejecutable instalado deja de arrancar tras mover la carpeta. Además, el banner del Vault tapa y bloquea controles esenciales en varias pantallas (incluido el botón Instalar de Mistral Vibe), el catálogo de asistentes en español queda vacío y persisten referencias visuales y de texto heredadas.

---

## 1. Artefacto y método

| Elemento | Valor verificado |
|---|---|
| Artefacto bajo prueba | `C:\Azuara\Chatsy Studio-v040\dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip` |
| Tamaño / SHA-256 v0.4.1 | `450392556` bytes / `5b2dadb690b852a61deb8caf9fdd4fc09f6f09f5a568d92c83ad30859e9a82d6` |
| Fecha de artefacto | `2026-12-22T22:10:53` |
| Artefacto de referencia v0.4.0 | `CHATSY-STUDIO-0.4.0-win-x64-portable.zip` — `450377694` bytes / `4b8ae9c90c8122e2c0f45d0bfb5e14938178d94626b3e849e6e1802e1522667c` |
| Copia principal aislada | `%TEMP%\opencode\mission027b\main` (puerto CDP 9390) |
| Copia Vault | `...\vault` → movida a `...\vault-moved` (puerto 9392) |
| Copia Mistral Vibe | `...\vibe` → movida a `...\vibe-moved` (puerto 9391) |
| Copia actualización | `...\update040` (v0.4.0) → overlay v0.4.1 en `...\update041` (puerto 9393) |
| Transporte CDP | `connectChatsyCDP()` filtrado de `docs/chatsy/cdp-tools/` (Playwright `connectOverCDP(transport)`), ignorando el target oculto `PowerService` |
| Datos | Perfiles sintéticos nuevos; sin credenciales, conversaciones ni datos del propietario |
| Limpieza | Procesos aislados detenidos por PID; copias temporales conservadas para reproducibilidad; `git status` del worktree MAGNA limpio; sin cambios en código de producción |

**Aislamiento de resolución global de runtimes (Mistral Vibe):** el host ya tenía `C:\Users\doc_haz\.local\bin\vibe-acp.exe` y un `uv` global en el PATH de usuario. Para probar una resolución limpia se respaldó `HKCU\Environment\Path` (`evidence/mission-027b/vibe/hkcu-path-backup.json` y `.reg`) y se filtraron temporalmente `.local\bin` y la carpeta winget de `uv`; el proceso aislado se lanzó además con PATH restringido. Al terminar se restauró el valor original y se verificó `restoredEqualsOriginal=True kind=ExpandString` (`evidence/mission-027b/vibe/hkcu-path-restore-verification.txt`). No se desinstaló ni modificó ningún runtime global.

**Nota de higiene:** durante la preparación sintética de v0.4.0 se activó por error el interruptor de inicio automático, lo que creó una entrada `HKCU\...\Run\com.chatsy.studio` apuntando a la copia temporal `update040`. Se eliminó esa entrada y se revirtió `app.launch_on_boot` a `false` antes de la prueba de actualización.

---

## 2. Arranque, identidad y diagnóstico portable

- **Arranque real:** confirmado en todas las copias aisladas. UA de v0.4.1:
  `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) CHATSYSTUDIO/0.4.1 Chrome/156.0.8078.159 Electron/45.8.2 Safari/537.36`.
- **Logs de arranque:** skills integradas instaladas con `version: 0.4.1`; sin errores en `app-error` de la copia principal (`main-app-error.log`, 0 líneas).
- **Diagnóstico Doctor (portable):** el informe copiado desde la UI muestra `Versión: 0.4.1`, `Aplicación empaquetada: Sí`, `Aplicación portátil: Sí`; checks de instalación, almacenamiento, configuración y runtime correctos. `provider-model: Problema` es esperado en un perfil sintético sin modelo configurado. Evidencia: `evidence/mission-027b/main/doctor/doctor-copied-report.txt`, `01-doctor-open.png`, `02-doctor-after-more.png`, y `main/defects/banner-and-tray.json`.
- **CHATSY Speech:** existe `resources\system-speech\chatsy-speech.exe` (349,696 bytes) en la copia extraída; no existe `cherry-system-speech.exe`. Se ejecutó el protocolo de capacidades contra el binario del artefacto (sin audio ni red): respuesta válida con 2 voces del sistema (`Microsoft Sabina Desktop - Spanish (Mexico)`, `Microsoft Zira Desktop - English (United States)`). Evidencia: `evidence/mission-027b/main/identity/speech-helper-check.json`.
- **Extensiones/privacidad:** la página de Extensiones está localizada y muestra «Los catálogos remotos opcionales están desactivados» por defecto; la lista de destinos ya no contiene `skills.cherryin.ai`. En un perfil v0.4.1 limpio la lista de proveedores no contiene `CherryIN` (`providerListHasCherryIn=false`). Notificaciones no muestra el antiguo interruptor «Oficial». Sin peticiones HTTP(S) automáticas observadas en arranque/traversal/flujos CDP (`nonFileNetworkEvents=0`, `networkRequests=[]`, 0 errores de consola).
- **Traversal de ajustes:** 27 páginas encontradas, 0 páginas faltantes, 0 imágenes rotas, 0 claves i18n sin traducir, 0 coincidencias de marca Cherry en texto y 0 eventos de error (`evidence/mission-027b/main/traversal/settings-traversal.json`, `main/core/core-flows.json`).
- **Avatares azules:** el selector de avatar del asistente nuevo muestra «Cobalto» (`#3B6EF6`, `rgb(59, 110, 246)`) como primera opción y seleccionada por defecto (`aria-pressed=true`), junto a las demás opciones; el avatar CHATSY visible también es azul. Evidencia: `evidence/mission-027b/main/identity/avatar-picker-check.json` y `avatar-picker-default-color.png`; fuente `packages/cherry-avatar/src/presets.ts` (`DEFAULT_CHERRY_IP_COLOR = 'cobalt'`).

---

## 3. ALWAYS PORTABLE / Mistral Vibe (`uv`) — **FALLO FUNCIONAL BLOQUEANTE**

### 3.1 Línea base del entorno

Sin restringir la resolución global, la copia aislada detectó el Mistral Vibe global preexistente en `C:\Users\doc_haz\.local\bin\vibe-acp.exe` como «Instalado» (`evidence/mission-027b/vibe/02-detail.json`, `02-mistral-vibe-detail-before-install.png`). Ese estado no demuestra la ruta portable; por eso se aplicó la restricción descrita en la sección 1 y se reinició la copia.

Con la restricción aplicada, Mistral Vibe figura como «No instalado» con el botón «Instalar» (`03-after-restrict.json`, `03-mistral-vibe-after-restrict.png`).

### 3.2 Intento A — lanzamiento normal con directorio de trabajo = carpeta de la app

Al pulsar **Instalar** en la UI (perfil sintético, sin runtimes globales visibles), la app falla de inmediato con el mensaje rojo:

> **«Instala primero uv en el sistema y vuelve a intentarlo.»**

Evidencia: `evidence/mission-027b/vibe/04-install-result.json`, `05-install-failed.png`, `vibe-app.log`.

Causa raíz observada en logs y código:

- `LocalAgentInstallService.installPackagePortable()` busca `uv` con `findExecutableInEnv()` sobre `getBinarySearchDirs()`, que incluye el `uv.exe` empaquetado en `resources\app.asar.unpacked\resources\binaries\win32-x64\uv.exe`.
- En Windows, `filterWindowsCommandCandidates()` de `src/main/utils/commandResolver.ts` (líneas 44–68) descarta cualquier candidato que esté dentro del árbol de `process.cwd()`. Al lanzar el ejecutable desde su carpeta (caso normal de doble clic en un portable), el `uv.exe` y `mise.exe` empaquetados quedan dentro de `process.cwd()` y se rechazan con:
  `Skipping potentially malicious executable in current directory`.
- Por eso el flujo portable no encuentra `uv` y devuelve `missing_runtime`; la UI muestra el mensaje rojo en lugar de ofrecer la instalación local de `uv` (ver mockups de referencia del usuario en la sección 3.5).

### 3.3 Intento B — lanzamiento con directorio de trabajo neutro (`C:\Azuara\Chatsy Studio`)

- **Bloqueo previo por el banner del Vault:** antes de poder pulsar Instalar, `CredentialVaultBanner` se superpone al botón **Instalar** (`banner {x:988,y:48,w:384,h:118}` vs `installBtn {x:1274,y:93,w:84,h:32}`, `overlap=true`). Playwright no pudo hacer clic porque el banner intercepta los eventos de puntero; fue necesario pulsar «Después» para continuar. Evidencia: `08-banner-over-vibe-install.png` y `06-install-neutral-result.json` (`overlapBeforeDismiss`).
- **Descarga/instalación real:** tras descartar el banner, la UI pasó a «Instalando…» y ejecutó el `uv.exe` empaquetado (no el `uv` global) con el entorno portable. El log muestra:
  `Installing local agent inside portable runtime` con `command` apuntando a `...\resources\app.asar.unpacked\resources\binaries\win32-x64\uv.exe`.
- **Archivos creados (sí quedan dentro de la carpeta portable):**
  - `chatsy-data\profile\Toolchain\mise\portable-tools\uv\bin\vibe-acp.exe`, `vibe.exe`, `vibe-app-server.exe`
  - `chatsy-data\profile\Toolchain\mise\portable-tools\uv\tools\mistral-vibe\...` y cachés en `...\portable-tools\uv\cache`
  - Inventario: 14,827 archivos, 561,591,490 bytes; `uv-receipt.toml` declara `mistral-vibe`; `uv = 0.13.6`.
  - Evidencia: `evidence/mission-027b/vibe/portable-tools-inventory.txt`, `vibe-app.log`.
- **Arranque directo del ejecutable antes de mover:** `uv-receipt`/launcher ejecutado con `VIBE_HOME` sintético devolvió `exit=0` y versión `mistral-vibe 3.2.8` (vibe-acp). Es decir, el binario existe y arranca al menos en su ruta original.
- **Fallo de detección en la UI:** tras completar la instalación, la app responde:
  > **«Instalación completada, pero no se encontró el comando. Comprueba PATH y detecta de nuevo.»**
  (estado `not_detected`; `10-install-result.png`, `06-install-neutral-result.json`).
  Causa observada en código: `BinaryManager.getToolSnapshots()`/`probeSystem()` excluye las rutas dentro de `feature.binary.data` (donde viven `portable-tools/uv/bin` y `shims`) al sondear PATH, y el `mise ls --json` no registra las herramientas instaladas por `uv tool`; además `selectInstallation()` solo encuentra `vibe-acp` si está en PATH de sistema (o shim de mise). Por eso el `vibe-acp.exe` recién instalado en `portable-tools/uv/bin` nunca se convierte en disponibilidad detectada.
- **Reinicio:** se detuvo la copia por PID y se relanzó en la misma carpeta. Mistral Vibe sigue mostrando **«No instalado»**, `Programa: vibe-acp`; pulsar «Detectar de nuevo» no cambia el resultado, aunque `portable-tools/uv/bin/vibe-acp.exe` (47,104 bytes) sigue existiendo. Evidencia: `11-vibe-after-restart.json`, `11-vibe-after-restart.png`.
- **Mover carpeta (`vibe` → `vibe-moved`):** se detuvo la copia, se movió la carpeta completa y se relanzó con el PATH restringido. La UI sigue mostrando **«No instalado»** y «Detectar de nuevo» no lo encuentra (`12-vibe-after-move.json`, `12-vibe-after-move.png`). Al ejecutar directamente el binario movido con `VIBE_HOME` sintético:
  > `exit=1` — `stderr: error: uv trampoline failed to canonicalize script path`
  El trampolín `vibe-acp.exe` contiene la ruta absoluta antigua en ASCII (`mission027b\vibe\chatsy-data`), y `uv-receipt.toml` también conserva las rutas antiguas; por tanto el ejecutable no sobrevive al movimiento de la carpeta.
- **Dependencia de Python fuera del portable:** `pyvenv.cfg` de `mistral-vibe` apunta a `home = C:\Users\doc_haz\AppData\Local\Python\pythoncore-3.14-64` (Python 3.14.7 del usuario), y `chatsy-data\profile\Toolchain\mise\portable-tools\uv\python` no se creó. Aunque `getPortableUvEnv()` define `UV_PYTHON_INSTALL_DIR`, `uv` prefirió el Python visible del sistema; el entorno no es autosuficiente para llevar la carpeta a otra máquina sin Python.

### 3.4 Evaluación de los requisitos de Mistral Vibe

| Requisito | Resultado |
|---|---|
| Instalación desde UI de CHATSY | **Falla:** `missing_runtime` con cwd normal; `not_detected` con cwd neutro |
| Provisión automática de `uv` sin instalación global | Parcial: usa el `uv.exe` empaquetado (no `uv` global), pero el flujo falla antes de instalar en lanzamiento normal y no registra la herramienta para la app |
| Rutas portables reales | Parcial: archivos bajo `chatsy-data\profile\Toolchain\mise\portable-tools\uv\...`, pero Python queda fuera y `uv-receipt`/trampolín usan ruta absoluta |
| Arranque del ejecutable | Sí en ruta original (`vibe-acp 3.2.8`); **falla tras mover** (`uv trampoline failed to canonicalize script path`) |
| Persistencia tras reinicio | Archivos persisten en disco; la app **no** reconoce el agente instalado |
| Mover carpeta y operar después | **Falla:** la app sigue sin detectarlo y el ejecutable movido no arranca |
| Sin winget/instalaciones globales/API comercial/auth personal | Cumplido en la prueba: sin winget, sin tocar globales, sin login ni llamadas a APIs comerciales; `VIBE_HOME` sintético para comprobaciones directas |

### 3.5 UX esperada mostrada por el usuario (solo referencia; no se implementó nada)

El usuario aportó dos mockups de cómo debería mostrarse la instalación; no se solicitó implementación, solo documentarla en la aceptación:

1. Página **«Herramientas portátiles»** con directorio `\chatsy-data\profile\Data\Toolchain\portable-tools\`, y filas para `uv / uvx`, `Python`, `Node.js / npm / npx`, `Git` y `Bun`, cada una con estado y botón **«Instalar localmente»**, y la leyenda **«Instalación portátil sin modificar el sistema anfitrión.»**
2. En Mistral Vibe, en lugar del mensaje rojo actual, una tarjeta **«Dependencia necesaria: uv»** indicando que Mistral Vibe requiere `uv` y que CHATSY puede instalarlo dentro de su carpeta portable sin modificar Windows, con botones **«Instalar uv localmente»** (primario) y **«Cancelar»**.

Observación de contraste: la ruta real actual es `chatsy-data\profile\Toolchain\mise\portable-tools\uv\...` (sin la capa `Data` del mockup); la UI actual muestra el error rojo `Instala primero uv en el sistema…`, no la tarjeta de dependencia local.

### 3.6 Correcciones mínimas recomendadas (Mistral Vibe / portable)

1. **No filtrar binarios empaquetados por el directorio actual:** en `filterWindowsCommandCandidates` (o en `installPackagePortable`) exceptuar explícitamente las rutas gestionadas de la app (`application.getPath('cherry.bin')`, `app.root`, `feature.binary.data`) o resolver `uv`/`mise` directamente desde `resources/.../binaries/win32-x64`, para que funcione el doble clic normal.
2. **Registrar y detectar las herramientas portables de `uv`/`npm`:** hacer que `BinaryManager.getToolSnapshots`/`probeSystem` incluyan `getPortableToolBinDirs()` como fuente gestionada (p. ej. `source: 'portable'`/ruta gestionada) en lugar de excluirlas; así `detect()` encontrará `vibe-acp.exe` tras instalar, reiniciar y mover, y `Instalar` devolverá éxito con la ruta portable correcta.
3. **Python realmente portable:** pasar `UV_PYTHON_PREFERENCE=only-managed` (o `--python-preference only-managed` / instalar Python en `Toolchain/portable-tools/python`) para que `pyvenv.cfg` apunte a la carpeta portable y no al Python del usuario.
4. **Trampolines reubicables:** los `.exe` trampolín de `uv tool install` en Windows incrustan rutas absolutas; tras mover la carpeta hay que reinstalar/regenerar el entrypoint (o usar un lanzador relativo dentro de `portable-tools/uv/bin`) antes de marcar la carpeta como movible.
5. **UX:** sustituir el error rojo de `missing_runtime` por la tarjeta «Dependencia necesaria: uv» con acción «Instalar uv localmente» / «Cancelar» (y, si se adopta el mockup, una página de Herramientas portátiles con las instalaciones locales); alinear la ruta mostrada con la real si se usa `chatsy-data\profile\Data\Toolchain\portable-tools\`.

---

## 4. CHATSY Vault / DPAPI — **funcionalidad OK, con defecto de solapamiento UI**

### 4.1 Flujos verificados correctamente (copia `vault` / `vault-moved`, puerto 9392)

| Paso | Resultado | Evidencia |
|---|---|---|
| Estado inicial | «Sin configurar», perfil portable; explicación de AES-256-GCM y DPAPI visible | `vault-panel-uninitialized.png`, `phase1-vault.json` |
| Inicializar con contraseña sintética | «Desbloqueado»; aviso de migración heredada | `01-vault-initialized-unlocked.png`, `phase1-vault.json` |
| Guardar credencial sintética (`sk-synthetic-v041-test-key`) | Guardada en BD como sobre cifrado (`__chatsyVault:1`, `kind:apiKeys`), sin texto plano en `user_provider.api_keys` | `phase1-vault.json`, `inspect-db.js` |
| Bloquear / desbloquear | Bloqueado oculta la clave; desbloquear la recupera | `phase1-vault.json` |
| Cambiar contraseña A→B | «Contraseña maestra actualizada»; A falla, B desbloquea | `phase1-vault.json`, `09-after-forget-unlock-with-new-password.png` |
| Recordar contraseña + reinicio | Crea `chatsy-data/credentials/remembered-key.bin` (47 bytes, binario DPAPI `v10…`, sin contraseña en claro); tras reiniciar la app se desbloquea automáticamente y la clave sigue disponible (`sk****-key`) | `phase1-vault.json`, `phase2-vault-restart.json`, `03-vault-remembered-unlocked.png`, `04-after-restart-autounlock.png`, `05-after-restart-provider-key.png` |
| Olvidar contraseña | Elimina `remembered-key.bin`; tras reiniciar queda «Bloqueado»; desbloquear con B funciona | `phase3-vault-forget.json`, `phase4-vault-after-forget.json`, `06-vault-forget-password.png`, `07-after-forget-restart-locked.png` |
| Conservación de credencial | Al desbloquear y pulsar «Mostrar clave» se revela exactamente `sk-synthetic-v041-test-key` | `phase5-key-reveal.json`, `11-provider-key-revealed.png` |
| Mover carpeta (`vault`→`vault-moved`) | Conserva `vault.json` (439 bytes) y `credentials/backups`; arranca bloqueada; desbloquea con B; la clave se revela correctamente | `phase6-vault-moved.json`, `phase6b-moved-key-reveal.json`, `15-vault-after-folder-move-restart.png`…`17-provider-key-revealed-after-move.png` |
| Explicación de limitaciones DPAPI | Texto explícito en el panel: «Se guarda cifrada con el llavero del sistema operativo (Windows DPAPI). Es específica de este equipo y usuario: no se transfiere al mover la carpeta portable a otra computadora, donde deberás escribir tu contraseña maestra.» | `phase1-vault.json`, `generalText` de la copia de actualización |

### 4.2 Defecto reproducido: solapamiento del banner superior del Vault

`CredentialVaultBanner` (`src/renderer/components/credentials/CredentialVaultPanel.tsx`, líneas 431–495) se renderiza con `fixed top-12 right-4 z-40` sin reservar espacio. Medido por DOM en la copia principal (ventana 1700×980):

- **Servicio de modelos:** banner `{x:988,y:48,w:384,h:118,r:1372,b:166}` se superpone con:
  - interruptor superior derecho `{x:1313,y:54,w:44,h:22}`;
  - botón/área «Agregar clave API» `{x:531,y:121,w:788,h:32}` (tapa su extremo derecho);
  - botón de gestión de claves API `{x:1325,y:121,w:32,h:32}`.
  Evidencia: `main/defects/banner-overlap-provider.png`, `main/defects/banner-and-tray.json`.
- **Agentes (Mistral Vibe):** el banner tapa el botón **Instalar** `{x:1274,y:93,w:84,h:32}` y bloquea físicamente el clic (Playwright: `credential-vault-banner … subtree intercepts pointer events`); también tapa «Iniciar sesión», «Chat», «Sincronizar modelos» y el estado «No instalado». Evidencia: `vibe/06-install-neutral-result.json` (`overlapBeforeDismiss`), `vibe/08-banner-over-vibe-install.png`, `vibe/12-vibe-after-move.png`.
- **Conversación sintética:** en la captura de la conversación el banner tapa parte del mensaje del usuario (`update/041-synthetic-conversation-after-upgrade.png`).
- **Configuración general:** en esa página no se midió solapamiento con controles (`overlapGeneral: []`).
- **Observación menor:** el banner actualiza su estado con un `setInterval(refresh, 15_000)` y puede mostrar unos segundos el estado anterior tras desbloquear manualmente (capturas 09/10); no bloquea la operación, pero conviene actualizarlo por evento.

**Corrección mínima recomendada:** sacar el banner del posicionamiento `fixed` superpuesto (por ejemplo, montarlo en el flujo del layout de ajustes/chat o reservar una franja superior derecho con padding/altura equivalente) para que no tape controles esenciales en ninguna pantalla; mantenerlo descartable y actualizar su estado con el evento de cambio del vault en lugar de solo polling de 15 s.

---

## 5. Actualización sintética v0.4.0 → v0.4.1

**Método:** el actualizador nativo está desactivado en la distribución (`CHATSY_APP_UPDATES_ENABLED = false` en `src/shared/utils/constants.ts:8`; `src/main/updater/config.ts` sin claves de producción). Se simuló una actualización portable realista: copia aislada v0.4.0 (`update040`, puerto 9393) con perfil sintético; luego se copió la carpeta y se extrajo el ZIP v0.4.1 encima (`update041`) sin borrar `chatsy-data` (el ZIP v0.4.1 no contiene `chatsy-data`). No se tocó la instalación del propietario.

**Datos sintéticos sembrados en v0.4.0:**
- 2 asistentes: `CHATSY` y `Asistente Sintetico 027B` (prompt/descripción sintéticos, emoji 🧪).
- Conversación `Conversacion sintetica 027B` (asistente CHATSY) con mensaje de usuario sintético.
- Preferencias: `app.tray.enabled=false`, `app.user.name="Synthetic User 027B"`, `app.user.about="Perfil sintético de aceptación 027B"`, `app.language="es-MX"`, `app.launch_on_boot=false`.
- Configuración de proveedor `chatsy-home`: `baseUrl=http://127.0.0.1:18127/v1`.
- Credencial sintética heredada (formato previo al vault): `user_provider.api_keys` con `sk-synthetic-v040-upgrade-027b` (id `synthetic-key-027b`).

**Resultados verificados en v0.4.1 (`update041`):**

|---|---|
| Arranque/UA | `CHATSYSTUDIO/0.4.1`; BD abre y migra sin errores | `update/041-current-state.png`, `041-upgrade-ui-check.json`/`041-ui-full-check.json` |
| Asistentes | `CHATSY` y `Asistente Sintetico 027B` presentes en BD y visibles en la barra lateral y en el selector «Agregar asistente» | `041-current-state.png`, `041-assistant-catalog-after-upgrade.png`, `041-ui-full-check.json` |
| Conversación y mensaje | `Conversacion sintetica 027B` visible en la lista de CHATSY; al abrirla muestra el mensaje sintético completo | `041-synthetic-conversation-after-upgrade.png`, `041-ui-full-check.json`, `v041-post-upgrade-snapshot.json` |
| Preferencias | `app.tray.enabled=false` (interruptor «Mostrar bandera del sistema» apagado), nombre visible «Synthetic User 027B» y «Acerca de mí» sintético; claves `settings.privacy.remote_catalogs.*` ya traducidas (0 claves faltantes) | `041-general-after-upgrade.png`, `041-personal-info-after-upgrade.png`, `041-vault-migration-check.json` |
| Configuración de proveedor | Endpoint `http://127.0.0.1:18127/v1` conservado | `041-provider-after-vault-migration.png`, `v041-post-vault-snapshot.json` |
| Credencial sintética | Tras inicializar el Vault en v0.4.1 (contraseña sintética), aparece «Las credenciales heredadas se migraron cuando fue posible»; la BD pasa a sobre cifrado `__chatsyVault:1 / kind:apiKeys / meta:[{id:"synthetic-key-027b"}]`, sin texto plano. Tras reiniciar la app (vault bloqueado) y desbloquear con la contraseña, la UI revela exactamente `sk-synthetic-v040-upgrade-027b` | `041-vault-initialized-migration.png`, `041-provider-after-vault-unlock.png`, `041-update-vault-unlock-key.json`, `v041-post-vault-snapshot.json` |

**Resultado:** **PASS** de preservación de datos y credenciales en la actualización portable v0.4.0→v0.4.1. Nota: la fila heredada `CherryIN` del perfil v0.4.0 se conserva en la BD (preservación de datos); la lista de proveedores de un perfil v0.4.1 limpio no la incluye. El actualizador nativo no está disponible por diseño en esta distribución, por lo que la prueba se realizó por reemplazo de archivos portable conservando `chatsy-data`.

---

## 6. Identidad y localización — defectos reproducidos

### 6.1 Catálogo de asistentes vacío en español (localización incompleta)

- `src/renderer/hooks/useAssistantCatalogPresets.ts` líneas 147–153 devuelve `[]` si el idioma empieza por `es`; en `resources/data` solo existen `agents-en.json` y `agents-zh.json` (no hay `agents-es.json`).
- En la UI es-MX, «Agregar asistente» solo muestra «Nuevo Asistente» y el asistente del usuario «CHATSY»; no aparecen los presets. Al buscar «traductor» solo aparece la tarjeta de creación rápida «💬 traductor Nuevo», sin resultados de catálogo.
- Evidencia: `main/defects/assistant-catalog-es-empty.png`, `main/defects/assistant-catalog.json`; captura adicional `main/core/screenshots/chat-add-assistant.png`.
- **Corrección mínima propuesta (preserva la funcionalidad):** eliminar el caso especial `if (normalized.startsWith('es')) return []` y usar `agents-en.json` como fallback para `es*` (o generar/publicar `agents-es.json` traducido). Así el catálogo vuelve a estar disponible en español sin perder presets ni búsqueda/filtros.

### 6.2 Imagen con «Chat With Cherry Studio»

- En **Configuración → Conexiones de dispositivos**, el paso 1 dice correctamente «CHATSY MOBILE aún no está disponible…», pero el panel derecho sigue renderizando `MobileAppShowcase` (`DeviceConnectionsPanel.tsx:1001`) con las imágenes heredadas `mobile-chat.webp`, `mobile-agent.webp`, `mobile-image.webp`.
- `mobile-chat.webp` contiene el texto **«Chat With Cherry Studio»** en el campo de entrada y avatares/iconos de cereza; `mobile-agent.webp` muestra el avatar de cereza.
- Evidencia: `main/traversal/screenshots/settings-21-device-connections.png`, `main/identity/device-connections-mobile-showcase.png`, `main/identity/extensions-settings-check.json`.
- **Corrección mínima propuesta:** ocultar `MobileAppShowcase` mientras CHATSY MOBILE no esté publicado, o sustituir las tres imágenes por arte CHATSY sin referencias a Cherry Studio.

### 6.3 Etiqueta «Mostrar bandera del sistema»

- En **Configuración general → Inicio y bandeja del sistema** aparece «Mostrar bandera del sistema» (traducción literal incorrecta de «Show Tray Icon»), mientras las cadenas vecinas usan «bandeja del sistema».
- Fuente: `src/renderer/i18n/locales/es-mx.json:7326` y `es-es.json:7327` → `"settings.tray.show": "Mostrar bandera del sistema"`; inglés `en-us.json:7326` → `"Show Tray Icon"`.
- Evidencia: `main/defects/general-tray-label.png`, `main/defects/banner-and-tray.json`.
- **Corrección mínima propuesta:** cambiar ambos locales a `"Mostrar icono en la bandeja del sistema"`.

### 6.4 Resumen de identidad/localización

| Elemento | Estado |
|---|---|
| Avatares azules por defecto | PASS (Cobalto `#3B6EF6` primero y seleccionado) |
| CHATSY Speech | PASS (existe `chatsy-speech.exe`, sin binario antiguo; protocolo responde) |
| Diagnóstico portable Doctor | PASS (`Aplicación portátil: Sí`, versión 0.4.1) |
| Traducciones generales / claves i18n | PASS (0 claves faltantes en 27 páginas) |
| Marca heredada en imágenes de dispositivos | **FAIL** («Chat With Cherry Studio» y avatar cereza) |
| Etiqueta de bandeja del sistema | **FAIL** («Mostrar bandera del sistema») |
| Catálogo de asistentes es-MX | **FAIL** (vacío; solo asistente propio) |
| Extensiones / proveedores / sin peticiones automáticas externas | PASS (catálogos remotos desactivados; sin CherryIN en perfil limpio; 0 peticiones externas) |
| Banner Vault sin solapamientos | **FAIL** (ver sección 4.2) |

---

## 7. Tres pruebas Vitest fallidas por `EPERM: symlink`

**Comando ejecutado** (desde `C:\Azuara\Chatsy Studio-v040`, sin elevar privilegios ni cambiar directivas de Windows):

```
node node_modules/vitest/vitest.mjs run --project main src/main/services/cliHost/__tests__/LocalAgentInstallService.test.ts --reporter=verbose
```

**Resultado:** `Test Files 1 failed (1)` — `Tests 3 failed | 65 passed | 17 skipped (85)`; duración 60.57 s. Salida completa: `evidence/mission-027b/misc/vitest-LocalAgentInstallService-041.txt`.

**Fallos (idénticos en naturaleza):**

1. `reads a system package version without launching the agent and finds a newer release` — `EPERM: operation not permitted, symlink ...` en `LocalAgentInstallService.test.ts:532`.
2. `finds an update for incompatible Copilot without upgrading through a different npm prefix` — `EPERM ... symlink` en la línea 561.
3. `upgrades an installed ACP package to the selected version instead of reusing it` — `EPERM ... symlink` en la línea 601.

**Clasificación:** **limitación ambiental de Windows sin elevación/Developer Mode**, no regresión funcional de v0.4.1. Evidencias:
- Los tres fallos ocurren en el fixture de prueba (`await symlink(...)` en directorios temporales) antes de ejercitar la lógica de la app.
- El archivo de prueba `LocalAgentInstallService.test.ts` no cambió entre v0.4.0 (`a0cb1b1728`) y v0.4.1 (`e722e948ca`): el diff solo muestra `LocalAgentInstallService.ts` (+70/−2), sin tocar las rutas de symlink.
- `git status --porcelain` del worktree MAGNA quedó vacío tras la ejecución.
- No se cambió la política de symlinks de Windows ni se pidió elevación para forzar resultados verdes.

---

## 8. Limitaciones y notas ambientales

- La prueba de Mistral Vibe requirió ocultar temporalmente el Mistral Vibe/uv globales preexistentes del host; esa restricción se revirtió exactamente. Sin esa restricción, la app reutiliza el `vibe-acp.exe` global (`02-detail.json`) y no permite evaluar la ruta portable.
- El actualizador nativo está deshabilitado en la distribución v0.4.1; la prueba de actualización se hizo con el método portable de reemplazo de artefacto conservando `chatsy-data`.
- No se probaron APIs comerciales, autenticación personal ni descargas fuera de las fuentes públicas de `uv`/PyPI para Mistral Vibe; no se hizo `winget` ni instalaciones globales.
- Los procesos aislados se detuvieron por PID; las copias temporales en `%TEMP%\opencode\mission027b` se conservan solo como respaldo de trabajo y todo el material relevante está copiado en `docs/chatsy/evidence/mission-027b/`.
- El worktree MAGNA (`C:\Azuara\Chatsy Studio-v040`) permanece sin cambios (`git status` limpio). No se tocó la instalación del propietario `C:\Azuara\CHATSY Studio Portable`, Q17 ni los informes previos.

---

## 9. Correcciones mínimas recomendadas (resumen para COMMAND/MAGNA)

| Prioridad | Área | Corrección mínima |
|---|---|---|
| Bloqueante | Mistral Vibe portable | Eximir rutas gestionadas/empaquetadas del filtro de directorio actual de `commandResolver` o resolver `uv` empaquetado directamente; registrar/detectar `portable-tools/{uv,npm}/bin` en `BinaryManager` para que la instalación quede «Instalada» tras instalar/reiniciar/mover |
| Bloqueante | Mistral Vibe portable | Forzar Python gestionado portable (`UV_PYTHON_PREFERENCE=only-managed` o provisión local) y resolver trampolines reubicables/rep-instalación tras mover la carpeta para evitar `uv trampoline failed to canonicalize script path` |
| Alta | Mistral Vibe UX | Sustituir el error rojo `missing_runtime` por la tarjeta «Dependencia necesaria: uv» con «Instalar uv localmente»/«Cancelar» (y, si aplica, la página de Herramientas portátiles del mockup) |
| Alta | Vault UI | Reubicar/encajar `CredentialVaultBanner` en el flujo para no tapar controles esenciales (Servicio de modelos, Agentes/Instalar, conversación) y actualizar su estado sin esperar 15 s |
| Media | Localización es-MX | Eliminar el retorno `[]` para `es*` en `useAssistantCatalogPresets.ts` (fallback a `agents-en.json` o añadir `agents-es.json`) |
| Media | Identidad visual | Retirar/sustituir las imágenes `mobile-chat.webp`, `mobile-agent.webp`, `mobile-image.webp` con «Chat With Cherry Studio»/avatar cereza, u ocultar `MobileAppShowcase` mientras CHATSY MOBILE no exista |
| Baja | Traducción | `es-mx.json`/`es-es.json`: `settings.tray.show` → «Mostrar icono en la bandeja del sistema» |
| Info | Tests | Los 3 fallos `EPERM: symlink` de `LocalAgentInstallService.test.ts` son ambientales de Windows sin elevación; no requieren cambio de producto ni elevar privilegios |

---

## 10. Índice de evidencia

Todo bajo `docs/chatsy/evidence/mission-027b/`:

- `artifacts-hashes.txt` — tamaños/SHA-256 de v0.4.1 y v0.4.0.
- `vibe/` — `01-inspect-agents.json`…`12-vibe-after-move.json/png`, `portable-tools-inventory.txt`, `uv-receipt`/`pyvenv.cfg` (en inventario), `vibe-app.log`, respaldo y verificación de PATH.
- `vault/` — `phase1-vault.json`…`phase6b-moved-key-reveal.json`, capturas 01–17, `vault-app.log`, `inspect-db.js`.
- `update/` — snapshots pre/post (`v040-seeded-snapshot.json`, `v041-post-upgrade-snapshot.json`, `v041-post-vault-snapshot.json`), BD pre `v040-pre-update.sqlite`, capturas 040/041, JSON de verificación y logs de ambas versiones.
- `main/` — `core/` (flujos y capturas), `traversal/` (27 páginas de ajustes), `doctor/` (informe copiado y capturas), `defects/` (catálogo vacío, solapamiento de banner, etiqueta de bandeja), `identity/` (selector de avatar, Extensiones/red, dispositivos, comprobación de `chatsy-speech.exe`), `main-app.log`, `main-app-error.log`.
- `misc/` — `vitest-LocalAgentInstallService-041.txt`, `artifacts-hashes.txt`.

**Fin del informe — se recomienda devolver a MAGNA para corregir los puntos bloqueantes antes de una nueva aceptación.**
