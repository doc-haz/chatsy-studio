# MISIÓN 027-D — ACEPTACIÓN FUNCIONAL FINAL (CHATSY STUDIO v0.4.1)

**Responsable:** EXTRA
**Fecha:** 2026-12-23
**Rama/commit del artefacto:** `mission027-functional-portable` / `3d3c215151c02d07b5932329e269809f747634af`
**Referencias:** `docs/chatsy/MISSION_027C_MAGNA_FUNCTIONAL_CONVERGENCE.md` (SHA-256 `4ab355f5b7f5eb7450877413f8b1440dcb331a7d4041383cc3dfb59818b34cc8`), `docs/chatsy/MISSION_027B_EXTRA_FUNCTIONAL_ACCEPTANCE.md` (SHA-256 `9a3b2495ec5eff8b832e8502787138d7ff1dd51840abcadb80e5615d159236ba`)

---

## 1. DICTAMEN FINAL

**`FUNCTIONAL ACCEPTANCE APPROVED WITH MINOR LIMITATIONS`**

Las correcciones FIX-01 a FIX-06 de la convergencia 027-C se confirman de forma independiente sobre el artefacto definitivo: instalación real de Mistral Vibe desde la UI, Python gestionado dentro de la carpeta portable, detección inmediata, persistencia tras reinicio, reparación automática offline tras mover la distribución, banner del Vault integrado en flujo sin bloquear controles, catálogo de asistentes restaurado, identidad visual corregida y migración sintética v0.4.0→v0.4.1 conservada. Se documentan limitaciones menores en la sección 8, incluida la prioridad de herramientas globales del host (punto 10 de las validaciones). Se recomienda la instalación personal de v0.4.1, con la salvedad de la limitación de prioridad global descrita.

---

## 2. ARTEFACTO Y TRAZABILIDAD

| Elemento | Valor verificado |
|---|---|
| ZIP definitivo | `C:\Azuara\Chatsy Studio-v040\dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip` |
| Tamaño | **449,461,561 bytes** |
| SHA-256 | **`ceb5b6bfde6edc2df1b410327172f41dcd2fbc484494645e5af52479707a1b8b`** |
| Commit / rama | `3d3c215151c02d07b5932329e269809f747634af` / `mission027-functional-portable` |
| Worktree MAGNA | `git status --porcelain` vacío antes y después |
| Artefacto rechazado 027-B | preservado sin tocar (`rejected-027b`, 450,392,556 bytes) |
| Instalación del propietario / Q17 / Norton / APIs comerciales | intactos; sin acceso a credenciales reales |

Evidencia de trazabilidad: `evidence/mission-027d/artifacts-and-provenance.txt`.

---

## 3. MÉTODO, AISLAMIENTO Y RESTRICCIONES

- **Copias aisladas nuevas** bajo `%TEMP%\opencode\mission027d\` extraídas del ZIP definitivo con `prepare-isolated-copy.ps1`:
  - `main` (CDP 9400): validaciones de UI, banner, catálogo, identidad, Doctor y regresión breve del Vault.
  - `vibe` (CDP 9401): instalación, reinicio y traslado `vibe → vibe-moved` de Mistral Vibe.
  - `update` (CDP 9402): perfil sintético v0.4.0 ya sembrado (asistente, conversación, preferencias, endpoint y credencial heredada) sobre el que se ejecutó el artefacto final para la comprobación breve de migración.
- **Lanzamiento normal:** en todos los casos `WorkingDirectory` = carpeta de la aplicación, sin atajos de PATH de proceso, con perfil sintético y sin datos del propietario.
- **Transporte:** CDP filtrado de `docs/chatsy/cdp-tools/cdp-client.cjs` (`connectChatsyCDP`), ignorando el target oculto de `PowerService`.
- **Restricciones de entorno cumplidas:** no se modificó código de producción, no se reconstruyó el artefacto, no se instaló nada globalmente, no se alteró Norton, no se consumieron APIs comerciales ni autenticación personal.
- **Registro/PATH persistente:** no se escribió en el registro de Windows. `HKCU\Environment\Path` mantuvo el mismo valor antes y después (`len=874`, `ExpandString`, SHA-256 UTF-16 `e292b2aecad1068edb3414328eedf039b8f148b1468d2534ff0c480040c59e4f`); las claves `HKCU\...\Run` antes/después son idénticas. Evidencia: `env-path-before.txt`, `env-path-after.txt`, `registry-constraint-check.txt`, `hkcu-environment-before.reg`, `hkcu-environment-after.reg`, `hkcu-run-before.json`, `hkcu-run-after.json`.
- **Salvaguarda temporal del binario global `vibe-acp`:** el host tenía de antemano `C:\Users\doc_haz\.local\bin\vibe-acp.exe` (47,104 bytes, SHA-256 `3d2773ad79bb9edb084b1e887ed5e91f232965856d6e843b9bc703da40276d22`). Para poder evaluar la instalación portable desde la UI sin que el binario global la ocultara, se renombró temporalmente a `vibe-acp.exe.mission027d-hidden` y se restauró al nombre original al terminar; se verificó `sizeMatches=true`, `shaMatches=true`, `lastWriteMatches=true`, `hiddenExists=false`. No se modificó el contenido ni el registro/PATH. Evidencia: `global-tool-guard/guard.json`, `restore.json`, `local-bin-before.txt`, `local-bin-after.txt`, `local-bin-after-final.txt`.
- **Limpieza:** todos los procesos aislados se detuvieron por PID; no quedan procesos `mission027d`.

---

## 4. VALIDACIONES OBLIGATORIAS (1–13)

| # | Validación | Resultado | Evidencia principal |
|---|---|---|---|
| 1 | Hash del ZIP definitivo | **PASS** — tamaño y SHA-256 coinciden exactamente | `artifacts-and-provenance.txt` |
| 2 | Extracción aislada con datos sintéticos | **PASS** — 3 copias nuevas, perfiles sintéticos; sin datos del propietario | método §3 |
| 3 | Inicio normal de CHATSY desde su directorio | **PASS** — UA `CHATSYSTUDIO/0.4.1 … Electron/45.8.2`; onboarding es-MX y UI operativa | `baseline.json`, `00-onboarding.png`, `01-workbench-banner.png` |
| 4 | Sección «Herramientas portátiles» | **PASS** — presente en Herramientas → Herramientas locales; `uv / uvx` v0.13.6 (uv empaquetado), `Python` y `Node.js / npm / npx` con ruta externa y botón `Instalar localmente`; texto «Instalación portátil sin modificar el sistema anfitrión.» | `baseline.json`, `05-tools-portable-runtimes.png` |
| 5 | Instalar Mistral Vibe desde la UI sin instalaciones globales | **PASS** (con el binario global ocultado temporalmente; ver §3 y §8.1) — clic en Instalar; 50.3 s; log `Installing local agent inside portable runtime`; `uv.exe` empaquetado de la app; todo instalado dentro de `vibe\chatsy-data\...`; sin winget ni rutas globales | `vibe-install.json`, `vibe-02-installing.png`, `vibe-03-installed.png`, `vibe-04-after-install.png`, `pyvenv-after-install.txt`, `uv-receipt-after-install.toml` |
| 6 | Detección inmediata y ejecución funcional sin APIs comerciales | **PASS** — UI muestra `Instalado`, ruta portable y «Instalación encontrada. Comprueba la conexión antes de activar.»; `vibe-acp.exe --version` → `exit=0`, `vibe-acp 3.2.8` con `VIBE_HOME` sintético y `PATH` restringido; sin llamadas a APIs comerciales | `vibe-install.json`, `vibe-after-install.json`, `vibe-04-after-install.png` |
| 7 | Reinicio y persistencia | **PASS** — tras detener y relanzar la misma carpeta, la UI sigue mostrando `Instalado` con la ruta portable y `vibe-acp.exe --version` sigue `exit=0` (`vibe-acp 3.2.8`) | `vibe-restart.json`, `vibe-05-restart.png` |
| 8 | Traslado de la distribución y reparación offline automática | **PASS** — tras `vibe → vibe-moved` y arranque normal, logs `PortableUv`: `Repairing relocated portable uv tool using local cache` (01:06:25) → `Repaired relocated portable uv tool` (01:06:29, ~4 s); `pyvenv.cfg` y `uv-receipt.toml` actualizados a `vibe-moved`; reparación desde caché local (`--offline --managed-python`) | `vibe-moved.json`, `vibe-06-moved.png`, `pyvenv-after-move.txt`, `uv-receipt-after-move.toml`, `vibe-app.log` |
| 9 | Mistral Vibe funciona después del traslado | **PASS** — UI muestra `Instalado` con ruta `vibe-moved\...\vibe-acp.exe`; ejecución directa `exit=0` (`vibe-acp 3.2.8`) | `vibe-moved.json`, `vibe-06-moved.png` |
| 10 | Prioridad upstream de herramientas globales | **CONFIRMADO QUE SÍ COMPROMETE EN HOSTS CON GLOBAL** — ver §5 y §8.1 | `baseline.json`, `vibe-global-priority.json`, `vibe-07-global-priority.png` |
| 11 | Banner del Vault no bloquea controles | **PASS** — banner en flujo (`position: static`, rect `{x:6,y:42,w:1376,h:46}`), 0 controles bloqueados por hit-test en workbench, General (normal y bloqueado), Proveedores, Agentes/Vibe, Herramientas, Dispositivos y vistas de Vibe antes/después de instalar/reiniciar/mover | `baseline.json`, `banner-obstruction-check.json`, `01-workbench-banner.png`, `03-general-vault-locked-banner.png`, `04-agents-vibe-locked-banner.png`, `vibe-01-before-install.png`…`vibe-07-global-priority.png` |
| 12 | Regresión breve del Vault y migración sintética | **PASS** — Vault: crear, añadir clave sintética, bloquear/desbloquear, recordar (crea `remembered-key.bin`), olvidar (lo elimina) y revelar clave exacta; BD con sobre cifrado sin texto plano. Migración v0.4.0→v0.4.1: asistente, conversación/mensaje, preferencias, endpoint y credencial heredada conservados y migrados al Vault; tras reinicio/desbloqueo revela la clave sintética exacta | `main-ui-vault.json`, `main-vault-db-check.json`, `update-phase1.json`, `update-phase2.json`, `update-db-snapshot.json`, `update-01…04*.png` |
| 13 | Catálogo de asistentes, identidad visual y diagnóstico portable | **PASS** — catálogo es-MX poblado (1282 caracteres, 52 controles visibles, incluye Product Manager; búsqueda `translator` devuelve resultados); Conexiones de dispositivos con tarjeta neutral CHATSY STUDIO sin imágenes heredadas ni «Chat With Cherry Studio»; etiqueta «Mostrar icono en la bandeja del sistema»; avatar por defecto Cobalto `rgb(59, 110, 246)`; `chatsy-speech.exe` presente (349,696 bytes, sin binario antiguo) y protocolo de capacidades con 2 voces; Doctor: `Versión: 0.4.1`, `Aplicación empaquetada: Sí`, `Aplicación portátil: Sí`; sin `CherryIN` en perfil limpio | `main-catalog-doctor.json`, `main-catalog-doctor2.json`, `02-assistant-catalog-es-mx.png`, `05-device-connections-neutral.png`, `03-general-tray-and-banner.png`, `identity-avatar-check.json`, `identity-avatar-picker.png`, `speech-helper-check.json`, `doctor-copied-report.txt`, `doctor-portable.png`, `baseline.json` |

---

## 5. MISTRAL VIBE / ALWAYS PORTABLE — DETALLE

### 5.1 Host limpio/salvaguardado (instalación portable real)

Con el binario global oculto temporalmente y lanzamiento normal `cwd = carpeta de la app`:

- La UI mostró `Mistral Vibe — No instalado` con botón `Instalar` (`vibe-01-before-install.png`).
- El clic en `Instalar` ejecutó el `uv.exe` empaquetado:
  `command = ...\mission027d\vibe\resources\app.asar.unpacked\resources\binaries\win32-x64\uv.exe`
  (`vibe-install.json`, `Installing local agent inside portable runtime`, sin advertencias `Skipping potentially malicious…`).
- A los **50.3 s** la UI mostró `Instalado`, ruta portable y confirmación verde; el encabezado muestra `Mistral Vibe v3.2.8` (`vibe-04-after-install.png`).
- Artefactos creados exclusivamente dentro de la carpeta portable:
  - `vibe\chatsy-data\profile\Toolchain\mise\portable-tools\uv\bin\vibe-acp.exe`, `vibe.exe`, `vibe-app-server.exe` (47,104 bytes cada uno).
  - `...\portable-tools\uv\tools\mistral-vibe\` con `uv-receipt.toml` (`python = "3.13"`), `pyvenv.cfg` con
    `home = ...\vibe\chatsy-data\profile\Toolchain\mise\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none`.
  - `...\portable-tools\uv\python\cpython-3.13.18-windows-x86_64-none` y caché local en `...\portable-tools\uv\cache`.
  - Marcador `.portable-root`.
- `vibe-acp.exe --version` con `VIBE_HOME` sintético y `PATH=C:\Windows\System32;C:\Windows`: `exit=0`, salida `vibe-acp 3.2.8`, sin stderr.
- Reinicio normal de la copia (misma carpeta): la UI mantiene `Instalado` y la ruta portable; `--version` sigue `exit=0` (`vibe-restart.json`, `vibe-05-restart.png`).
- Traslado `vibe → vibe-moved` y arranque normal desde la nueva carpeta:
  - `PortableUv` registra reparación automática desde caché local a las 01:06:25 y la completa a las 01:06:29 (~4 s).
  - `pyvenv.cfg` y `uv-receipt.toml` quedan reescritos con la ruta `vibe-moved`; la UI muestra `Instalado` con la ruta movida; `vibe-acp.exe --version` → `exit=0` (`vibe-acp 3.2.8`).
  - Evidencia: `vibe-moved.json`, `vibe-06-moved.png`, `pyvenv-after-move.txt`, `uv-receipt-after-move.toml`, `vibe-app.log`.

### 5.2 Respuesta a la validación 10: prioridad de herramientas globales

**Sí, la prioridad upstream de herramientas globales compromete el uso de las herramientas portátiles gestionadas cuando el host ya tiene un `vibe-acp` global visible en PATH.**

- **Antes de la salvaguarda (host sin tocar):** en la copia `main`, Mistral Vibe aparecía directamente como `Instalado` con `Programa = C:\Users\doc_haz\.local\bin\vibe-acp.exe` y **sin botón `Instalar`** (`baseline.json`, `04-agents-vibe-global-baseline.png`). En ese estado no es posible instalar la variante portable desde la UI.
- **Después de instalar y reparar el portable, con el global restaurado y la app relanzada:** la UI volvió a seleccionar `C:\Users\doc_haz\.local\bin\vibe-acp.exe` como `Programa` (`vibe-global-priority.json`, `vibe-07-global-priority.png`), aunque los archivos gestionados seguían presentes en `vibe-moved\...\portable-tools\uv\bin\vibe-acp.exe` y la ejecución directa de ese binario portable seguía devolviendo `exit=0` (`vibe-acp 3.2.8`).
- **Alcance:** el comportamiento es el documentado por MAGNA en 027-C §6.1 (`BinaryManager.getToolSnapshots` prefiere `system[name]` para `agentCommands` antes que `portable`). En un host sin `vibe-acp` global (o con el binario global retirado), el flujo portable completo funciona como se verificó en §5.1. En el host actual, que conserva un `vibe-acp` global preexistente, la app mostrará y usará ese binario global en lugar del gestionado; el portable instalado no se borra y sigue siendo reparable/ejecutable directamente.

---

## 6. VAULT / BANNER / MIGRACIÓN SINTÉTICA — DETALLE BREVE

### 6.1 Banner del Vault

- `CredentialVaultBanner` ya no usa `fixed top-12 right-4`; se renderiza en flujo entre la barra de pestañas y el contenido (`AppShellContent`) con `position: static`.
- Medición DOM en ventana 1700×980: banner `{x:6,y:42,w:1376,h:46}`; `overlapCount=0` en workbench, Configuración general, Servicio de modelos, Agentes/Mistral Vibe, Herramientas, Conexiones de dispositivos; en estado bloqueado del Vault en General y Agentes, el hit-test (`elementFromPoint`) devuelve **0** controles bloqueados (`banner-obstruction-check.json`). Capturas: `01-workbench-banner.png`, `02-general-tray-and-banner.png`, `03-providers-banner.png`, `05-tools-portable-runtimes.png`, `03-general-vault-locked-banner.png`, `04-agents-vibe-locked-banner.png`, `vibe-01-before-install.png`…`vibe-07-global-priority.png`.
- El evento `chatsy:credential-vault-status-changed` sincroniza el estado del banner sin esperar el polling de 15 s.

### 6.2 Regresión breve del Vault (`main`, puerto 9400)

- Inicialización con contraseña sintética `Sintetica-027D-A!` → `Desbloqueado` (`vault-01-initialized.png`).
- Alta de clave API sintética `sk-synthetic-027d-vault-key`; `user_provider.api_keys` queda como sobre cifrado (`__chatsyVault:1`, `kind: apiKeys`, `meta` con id sintético) sin texto plano (`main-vault-db-check.json`).
- Bloqueo/desbloqueo, opción «Recordar contraseña en este equipo» → crea `remembered-key.bin` (`vault-02-remembered.png`), «Dejar de recordar contraseña» → lo elimina (`vault-03-forgotten.png`), credencial conservada y revelada exactamente como `sk-synthetic-027d-vault-key` (`main-ui-vault.json`, `vault-04-provider-key.png`).

### 6.3 Migración sintética v0.4.0 → v0.4.1 (`update`, puerto 9402)

Perfil sintético v0.4.0 conservado de 027-B (sembrado antes de actualizar) sobre el artefacto definitivo sin tocar la instalación del propietario:

- **Arranque:** UA `CHATSYSTUDIO/0.4.1`; onboarding ausente; botón de usuario `Synthetic User 027B`.
- **Datos preservados:** asistentes `CHATSY` y `Asistente Sintetico 027B`; tema `Conversacion sintetica 027B` con el mensaje `Mensaje sintético del usuario 027B para verificar la actualización v0.4.0 a v0.4.1.` visible en la UI; preferencias `app.tray.enabled=false`, `app.user.name="Synthetic User 027B"`, `app.user.about` y `app.launch_on_boot=false`; endpoint `http://127.0.0.1:18127/v1`.
- **Credencial heredada:** `user_provider.api_keys` legacy `sk-synthetic-v040-upgrade-027b` (id `synthetic-key-027b`); al inicializar el Vault en v0.4.1 se cifra en sobre (`__chatsyVault:1`, `kind: apiKeys`, `meta:[{id:"synthetic-key-027b"}]`), sin texto plano; tras reiniciar (Vault bloqueado) y desbloquear con la contraseña sintética, la UI revela exactamente `sk-synthetic-v040-upgrade-027b` (`update-phase1.json`, `update-phase2.json`, `update-db-snapshot.json`, `update-01-conversation.png`…`update-04-provider-after-unlock.png`).
- La fila heredada `CherryIN` del perfil v0.4.0 se conserva como dato de usuario (el perfil limpio v0.4.1 no la incluye), comportamiento esperado de preservación.

---

## 7. IDENTIDAD, CATÁLOGO, DIAGNÓSTICO Y HERRAMIENTAS PORTÁTILES

- **Catálogo de asistentes es-MX:** diálogo «Agregar asistente» con 1282 caracteres y 52 controles visibles, incluyendo `Product Manager`, `Strategy Product Manager`, `Community Operations`, etc.; búsqueda `translator` devuelve múltiples presets (incluido `English Translator and Improver`). Búsqueda `traductor` solo produce la tarjeta de creación rápida porque los nombres/prompts siguen en inglés (limitación aceptada). Evidencia: `main-catalog-doctor.json`, `main-catalog-doctor2.json`, `02-assistant-catalog-es-mx.png`.
- **Conexiones de dispositivos:** `data-testid="device-connections-neutral-preview"` visible con texto CHATSY STUDIO, sin `<img>` heredadas (`mobile-chat/agent/image.webp`), `hasCherryStudioText=false`, `hasLegacyWebp=false`; texto honesto sobre CHATSY MOBILE no disponible. Evidencia: `05-device-connections-neutral.png`, `main-ui-vault.json`.
- **Bandeja del sistema:** UI muestra «Mostrar icono en la bandeja del sistema»; `hasBandera=false`, `hasBandeja=true` (`baseline.json`, `02-general-tray-and-banner.png`).
- **Avatares:** selector «Color del avatar» con `Cobalto` seleccionado (`aria-pressed=true`, `rgb(59, 110, 246)`) como primera opción; resto de paleta en orden. Evidencia: `identity-avatar-check.json`, `identity-avatar-picker.png`.
- **CHATSY Speech:** `vibe-moved\resources\system-speech\chatsy-speech.exe` presente (349,696 bytes), `cherry-system-speech.exe` ausente; protocolo de capacidades responde con 2 voces (`voicesCount=2`, `appleAssetStatus="unsupported"`). Evidencia: `speech-helper-check.json`.
- **Doctor portable:** informe copiado: `Versión: 0.4.1`, `Aplicación empaquetada: Sí`, `Aplicación portátil: Sí`; sin errores de consola en la copia principal (`main-app-error.log` vacío). Evidencia: `doctor-copied-report.txt`, `doctor-portable.png`, `main-catalog-doctor2.json`.
- **Extensiones/Proveedores:** perfil limpio sin `CherryIN`; `providerHasCherryIn=false` (`baseline.json`).
- **Herramientas portátiles (observación menor):** la sección lista `uv / uvx v0.13.6` con el `uv.exe` empaquetado y `Python`/`Node.js` como `No instalado` con sus rutas externas y botón `Instalar localmente`; tras instalar Mistral Vibe, la sección sigue mostrando `Python No instalado` pese a existir el Python gestionado 3.13.18 bajo `portable-tools\uv\python\` (la sonda de la sección solo inspecciona `portable-tools/{uv,npm}/bin`). No bloquea Mistral Vibe, que usa correctamente su Python gestionado; se documenta como observación menor de UI (`vibe-tools-after.json`, `vibe-08-tools-after-install.png`).

---

## 8. LIMITACIONES Y OBSERVACIONES MENORES

1. **Prioridad de herramientas globales (punto 10):** en este host, con `C:\Users\doc_haz\.local\bin\vibe-acp.exe` presente en PATH, la detección de v0.4.1 prefiere el binario global sobre el portable y la UI muestra/usa el global, sin ofrecer la instalación portable si ya lo detecta como instalado. La instalación/reparación portable funciona íntegramente cuando no hay `vibe-acp` global visible; el binario portable puede seguir usándose directamente. Para uso personal estrictamente portable en este equipo, retirar/renombrar el `vibe-acp` global preexistente (acción del propietario, no realizada por EXTRA) o instalar en un entorno sin él.
2. **Traducciones individuales del catálogo:** los 780 presets están disponibles con categorías/búsqueda en español, pero los nombres/prompts individuales permanecen en inglés (limitación aceptada; no se convierte en nueva misión).
3. **Estado de Python en Herramientas portátiles:** la sección no refleja el Python gestionado provisionado indirectamente por la instalación de Mistral Vibe; mejora visual menor, sin impacto funcional en el agente.
4. **Fallos ambientales de symlink:** se reutiliza la clasificación documentada en 027-B §7 / 027-C §6.7 (3 fallos `EPERM: symlink` de `LocalAgentInstallService.test.ts` en Windows sin elevación); no se repitió la suite completa ni se alteró la política de Windows.
5. **Ausencia de firma Authenticode y pruebas físicas:** el binario no está firmado (`NotSigned`) y no se realizaron pruebas en equipos físicos distintos, VM Windows limpia, USB ni cambio real de letra de unidad (limitaciones aceptadas; no se convierten en nuevas misiones).
6. **Nota ambiental:** durante la sesión se observó un diálogo de error de .NET Framework (`HwndProxyElementProvider`, «Acceso denegado») en el escritorio del host, ajeno a las copias aisladas y sin efecto sobre la ejecución de CHATSY; no se investigó por no ampliar alcance.

---

## 9. RECOMENDACIÓN

Se recomienda la **instalación personal de CHATSY STUDIO v0.4.1** desde el ZIP definitivo (`ceb5b6bf…`), con la advertencia de la limitación §8.1: si el propietario desea que Mistral Vibe se ejecute desde el entorno gestionado portable en este mismo equipo, debe retirar/ocultar previamente el `vibe-acp.exe` global de `C:\Users\doc_haz\.local\bin`; de lo contrario CHATSY detectará y usará ese binario global. No se requiere ninguna otra corrección bloqueante para aprobar la versión.

---

## 10. EVIDENCIA

- Directorio: `docs/chatsy/evidence/mission-027d/` — 76 archivos de evidencia (~3.18 MB) más el manifiesto `SHA256SUMS.txt`.
- Manifiesto de hashes: `docs/chatsy/evidence/mission-027d/SHA256SUMS.txt` (SHA-256 del manifiesto: `0a80921c4c370da85c00e78bb87d99a6e00640c3029bfa96a771b2955fc874a8`).
- Capturas clave: `vibe-01-before-install.png`, `vibe-02-installing.png`, `vibe-03-installed.png`, `vibe-04-after-install.png`, `vibe-05-restart.png`, `vibe-06-moved.png`, `vibe-07-global-priority.png`, `02-assistant-catalog-es-mx.png`, `05-device-connections-neutral.png`, `05-tools-portable-runtimes.png`, `03-general-vault-locked-banner.png`, `identity-avatar-picker.png`, `update-01-conversation.png`…`update-04-provider-after-unlock.png`, `vault-01…04*.png`, `doctor-portable.png`.
- JSON/logs: `baseline.json`, `vibe-install.json`, `vibe-after-install.json`, `vibe-restart.json`, `vibe-moved.json`, `vibe-global-priority.json`, `vibe-tools-after.json`, `main-ui-vault.json`, `main-vault-db-check.json`, `update-phase1.json`, `update-phase2.json`, `update-db-snapshot.json`, `banner-obstruction-check.json`, `global-tool-guard/*`, `registry-constraint-check.txt`, `vibe-app.log`, `update-app.log`, `main-app.log`.
- Hash del informe: se registra en el sidecar `docs/chatsy/MISSION_027D_EXTRA_FINAL_ACCEPTANCE.md.sha256` (SHA-256 calculado sobre este archivo tras su redacción final).
