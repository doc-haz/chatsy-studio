# CHATSY STUDIO — Detecciones de Norton

> Registro de detecciones notificadas por el propietario. Las reglas de trabajo son: no desactivar Norton, no modificar sus configuraciones automáticamente, no crear exclusiones generales y continuar con las tareas no afectadas cuando un proceso legítimo resulte bloqueado.

## 2026-12-18 — IDP.HELU.PSE97: detección de la línea de comandos

### Datos reportados por Norton

- Producto: Norton — Protección conductual.
- Amenaza: `IDP.HELU.PSE97: detección de la línea de comandos`.
- Tipo: Misceláneo — Software malicioso que podría dañar tus datos, tu equipo o tu red.
- Estado: Reparado.
- Detectado en el equipo: 2026-11-28 16:43.
- Último uso: 2026-12-17 21:23.
- Elemento de inicio: Sí (según la alerta de Norton).
- Clasificación Norton: Muchos usuarios / Maduro / Riesgo alto.
- Hash de archivo eliminado en la alerta: `14E086393D14A1FCF18F12BF8A154879`.

Actividad reportada:

| Ruta | Tipo | Estado |
|---|---|---|
| `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` | Proceso | Finalizado |
| `C:\Azuara\Chatsy Studio\resources\binaries\win32-x64\rg.exe` | Proceso | Finalizado |
| `C:\Users\doc_haz\AppData\Local\Temp\__PSSCRIPTPOLICYTEST_TLFGCQ2U.HCV.PS1` | Archivo | Eliminado |
| Hash `14E086393D14A1FCF18F12BF8A154879` | Archivo | Eliminado |

### Ejecutable afectado, procedencia y versión

- Ruta en el proyecto: `C:\Azuara\Chatsy Studio\resources\binaries\win32-x64\rg.exe`.
- Herramienta: **ripgrep** (`rg.exe`), buscador de texto de código abierto usado por la app y las pruebas.
- Procedencia: descargado por `scripts/download-binaries.js` desde el release oficial de BurntSushi/ripgrep:
  `https://github.com/BurntSushi/ripgrep/releases/download/14.1.1/ripgrep-14.1.1-x86_64-pc-windows-msvc.zip`.
- Versión reportada por el binario: `ripgrep 14.1.1 (rev 4649aa9700)`, con `+pcre2` y PCRE2 10.43.
- Tamaño: `5,407,744` bytes.
- Copia en caché compartida: `.git\cherry-binaries\win32-x64\rg\14.1.1\rg.exe` (mismo tamaño y timestamp; hard link de la descarga).
- Firma Authenticode: `NotSigned` (el release oficial de ripgrep para Windows no está firmado; no tiene metadatos de empresa/versión de archivo).

Hashes:

- `rg.exe` del proyecto — SHA-256: `f162b54de2adfc72d78adb1dbada2dedda111ae0a5e2f6e9500f4f909664c5d2`.
- `rg.exe` de la caché — SHA-256: `f162b54de2adfc72d78adb1dbada2dedda111ae0a5e2f6e9500f4f909664c5d2`.
- MD5 informativo del `rg.exe` actual: `221254977da4eec7b09733b68df6c15e`.
- El hash de la alerta (`14E086393D14A1FCF18F12BF8A154879`) **no corresponde a `rg.exe`**; corresponde al elemento eliminado por Norton, consistente con el `.ps1` temporal eliminado y con el hash de archivo listado en la actividad.

### Verificación de integridad contra la distribución oficial

Ejecutada el 2026-12-18 en el equipo del propietario:

1. Se descargó el ZIP oficial `ripgrep-14.1.1-x86_64-pc-windows-msvc.zip` desde la URL fijada en `scripts/download-binaries.js`.
2. SHA-256 del ZIP descargado: `d0f534024c42afd6cb4d38907c25cd2b249b79bbe6cc1dbee8e3e37c2b6e25a1`.
   Coincide con el SHA-256 fijado en `scripts/download-binaries.js` para `win32-x64`/`win32-arm64`.
3. Se extrajo `ripgrep-14.1.1-x86_64-pc-windows-msvc/rg.exe` del ZIP oficial.
4. SHA-256 del `rg.exe` oficial: `f162b54de2adfc72d78adb1dbada2dedda111ae0a5e2f6e9500f4f909664c5d2`.
5. Coincide byte a byte con el `rg.exe` del proyecto y con la copia de la caché compartida.

Resultado: **íntegro y idéntico a la distribución oficial de ripgrep 14.1.1**. No se reemplazó ni modificó el binario.

### Operación que provocó la detección

- La actividad de Norton registra `powershell.exe` como proceso padre que ejecutó `rg.exe` del proyecto y que creó/eliminó `__PSSCRIPTPOLICYTEST_TLFGCQ2U.HCV.PS1` en `%TEMP%`.
- `__PSSCRIPTPOLICYTEST_*.ps1` es un archivo temporal de sonda de política de ejecución de Windows PowerShell; no pertenece al repositorio ni a la aplicación.
- En el proyecto, `rg.exe` se ejecuta como búsqueda de texto del proyecto/servidor de archivos y en pruebas; no existe en el código una invocación a PowerShell para lanzar `rg.exe` (`scripts/download-binaries.js` usa `curl` y extracción ZIP en Node; el buscador se lanza directamente desde Node/Electron).
- La operación identificada es una **búsqueda de texto con el `rg.exe` empaquetado en el proyecto lanzada desde una sesión de PowerShell** durante tareas de desarrollo/sesión de trabajo (coincide con el horario del último uso reportado). No es una operación del producto instalado ni un mecanismo de persistencia del repositorio.
- Norton muestra solo el resumen de actividad; la línea de comandos completa no está disponible en la captura del propietario. Si la alerta reaparece, capturar la línea de comandos/árbol de procesos desde el detalle de Norton.

### Interrupciones, impacto y evaluación de falso positivo

- Norton terminó los procesos `powershell.exe` y `rg.exe`, eliminó el `.ps1` temporal y el archivo asociado al hash `14E086...`; el estado quedó como **Reparado**.
- No se detectó pérdida de archivos del repositorio: `rg.exe` sigue presente en `resources/binaries/win32-x64/` y en la caché, y su SHA-256 coincide con el release oficial.
- La ejecución de `rg.exe` fue interrumpida por Norton; no se modificó código ni configuración para evadir la protección.
- Evaluación: **falso positivo probable de detección conductual de línea de comandos**. Evidencia: binario oficial íntegro, sin firma Authenticode, proceso padre PowerShell y sonda temporal estándar de PowerShell; el hash reportado no coincide con `rg.exe`; no hay componente del proyecto que cree autoarranque con esos archivos.
- No se modificó Norton, no se desactivó su protección y no se establecieron exclusiones generales ni específicas.

### Acciones para el propietario

- No es necesario desactivar Norton; si vuelve a aparecer, revisar el detalle completo de la alerta para confirmar la línea de comandos.
- Si Norton pusiera en cuarentena `rg.exe`, restaurarlo o regenerarlo con `pnpm download:binaries` (con Node 26 en PATH) y volver a verificar el SHA-256 contra `f162b54de2adfc72d78adb1dbada2dedda111ae0a5e2f6e9500f4f909664c5d2` / el ZIP oficial.
- Si el propietario decide autorizar una exclusión, debe ser específica para `C:\Azuara\Chatsy Studio\resources\binaries\win32-x64\rg.exe` o la carpeta de binarios del proyecto, nunca para PowerShell ni para toda la carpeta temporal; esta acción no se ejecuta automáticamente.
- Las tareas no afectadas por la detección continúan; las pruebas y builds que requieran `rg.exe` pueden reintentarse cuando Norton termine la reparación.

## 2026-12-19 — IDP.HELU.PSD11: bloqueo del portable SFX v0.1.2

### Datos reportados por Norton y evidencia de auditoría

- Producto: Norton — Protección conductual.
- Amenaza: `IDP.HELU.PSD11` (alerta de amenaza bloqueada: el archivo estaba marcado como infectado).
- Archivo afectado: copia temporal de `CHATSY-STUDIO-0.1.2-win-x64-portable.exe`, con SHA-256 `ddcbd9e3e6094fa57674babfa64df0c46b119068188245d081e27b5c1978d952`, idéntico al artefacto oficial registrado en `dist/SHA256SUMS.txt`.
- Fecha/hora: 2026-12-19, 16:29–16:30 (captura del propietario).
- Fuente: `docs/chatsy/AUDIT_V012_EXTRA.md`, hallazgo N-02.
- Acción: Norton bloqueó el archivo; **no se desactivó Norton, no se crearon exclusiones y no se reintentó el portable 0.1.2**.

### Evaluación

- El SHA-256 de la copia bloqueada coincide con el portable oficial `ddcbd9e3…` y los hashes de `dist/SHA256SUMS.txt` no cambiaron. La auditoría v0.1.2 verificó además `app.asar` y su correspondencia con el paquete embebido en setup/portable.
- El portable v0.1.2 era un autoextraíble NSIS/7z sin firma Authenticode que se extraía y ejecutaba desde `%TEMP%`. Ese patrón es compatible con una detección conductual heurística de un binario no firmado; se considera un **falso positivo probable**, no una confirmación de malware. No se declara falso positivo definitivo ni se solicita exclusión.
- No se ejecutó el instalador NSIS ni se modificó la configuración de Norton.

### Respuesta desde v0.2.0 y procedimiento si vuelve a ocurrir

- La distribución oficial Windows x64 desde v0.2.0 es un **ZIP portable autocontenido** con `win-unpacked` y marcador `chatsy-portable.json`; no hay instalador NSIS ni autoextraíble SFX y el ejecutable se lanza desde la carpeta extraída, sin extracción a `%TEMP%`. v0.2.1, v0.2.2, v0.2.3, v0.2.4, v0.3.0 y v0.3.1 mantienen el mismo formato y procedimiento. El Native Updater v0.3.1 permanece deshabilitado por defecto (`CHATSY_APP_UPDATES_ENABLED=false`), sin autoridad de prueba por entorno, y no modifica el empaquetado.
- Los artefactos siguen sin firma Authenticode (A-02 abierto). Verifica SHA-256/SHA-512 antes de ejecutar (`dist/SHA256SUMS-0.3.1.txt` y `dist/SHA512SUMS-0.3.1.txt` para v0.3.1; `dist/SHA256SUMS-0.3.0.txt` y `dist/SHA512SUMS-0.3.0.txt` para v0.3.0; `dist/SHA256SUMS-0.2.4.txt` y `dist/SHA512SUMS-0.2.4.txt` para v0.2.4; `dist/SHA256SUMS-0.2.3.txt` y `dist/SHA512SUMS-0.2.3.txt` para v0.2.3; `dist/SHA256SUMS-0.2.2.txt` y `dist/SHA512SUMS-0.2.2.txt` para v0.2.2; `dist/SHA256SUMS-0.2.1.txt` y `dist/SHA512SUMS-0.2.1.txt` para v0.2.1; `dist/SHA256SUMS-0.2.0.txt` y `dist/SHA512SUMS-0.2.0.txt` para el histórico v0.2.0).
- Procedimiento de prueba controlada: extraer el ZIP en una carpeta local, ejecutar una sola vez en entorno autorizado y observar Norton. **Si Norton bloquea, detener la prueba**, no desactivar Norton, no crear exclusiones, documentar el caso como `BLOCKED` con captura, ruta y hashes, y continuar únicamente con las tareas no afectadas.
- Resultado de la validación controlada del ZIP v0.2.0 (2026-12-19): se extrajo el ZIP en una ruta con espacios y carácter `Ñ` y se realizaron tres arranques controlados con perfil aislado (extracción, migración/vault/respaldo y carpeta movida). La aplicación arrancó, respondió y cerró con código 0 en los tres casos; **no se observó bloqueo ni detección de Norton en el entorno del propietario** durante esas ejecuciones. No se desactivó Norton ni se crearon exclusiones. Esta observación no constituye garantía para otros equipos; la firma Authenticode (A-02) sigue pendiente.
- Resultado de la validación controlada del ZIP v0.2.1 (2026-12-20): SHA-256 `20c73186c2693d803948ca27f0b09c14eaae50be098a7cd66ccb93d6ab9802ec`; se extrajo en una ruta aislada con espacios y `Ñ` y se ejecutaron tres arranques controlados (perfil nuevo, migración/vault/Unicode y carpeta movida) con 115/115 aserciones en verde y cierres limpios código 0. **No se observó bloqueo ni detección de Norton en el entorno del propietario.** Norton no fue desactivado y no se crearon exclusiones. La prueba en VM limpia/segunda PC con otro antivirus y la firma Authenticode (A-02) siguen pendientes.
- Resultado de la validación controlada del ZIP v0.2.2 (2026-12-20): SHA-256 `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`; se extrajo limpiamente con 7-Zip en rutas aisladas con espacios y `Ñ` (`CHATSY STUDIO 0.2.2 - Ñandú limpio` y `… actualizado`) y se ejecutaron tres arranques controlados (perfil nuevo 0.2.2, origen 0.2.1 con datos sembrados y actualización 0.2.2 conservando `chatsy-data`) con **99/99 aserciones en verde, 0 fallos** y cierres limpios código 0 sin cierres forzados. **No se observó bloqueo ni detección de Norton en el entorno del propietario.** Norton no fue desactivado y no se crearon exclusiones. La prueba en VM limpia/segunda PC con otro antivirus y la firma Authenticode (A-02) siguen pendientes.
- Resultado de la validación controlada del ZIP v0.2.3 (2026-12-20): SHA-256 `f1de6b22727035af3e1b3e437ec32f12fd2d8e929f8efc92778f7fb53eea8ffc`; se extrajo limpiamente con 7-Zip en rutas aisladas con espacios y `Ñ` (`CHATSY STUDIO 0.2.3 - Ñandú limpio` y `… actualizado`) y se ejecutaron tres arranques controlados (perfil nuevo 0.2.3, origen 0.2.2 con datos sembrados y actualización 0.2.2 → 0.2.3 conservando `chatsy-data`) con **106/106 aserciones en verde, 0 fallos** y cierres limpios código 0 sin cierres forzados. **No se observó bloqueo ni detección de Norton en el entorno del propietario.** Norton no fue desactivado y no se crearon exclusiones. La prueba en VM limpia/segunda PC con otro antivirus y la firma Authenticode (A-02) siguen pendientes.

## 2026-12-22 — IDP.HELU.PSE97: bloqueo de powershell.exe durante sesión de análisis (NOVA)

### Datos reportados por Norton

- Producto: Norton — Protección conductual.
- Amenaza: `IDP.HELU.PSE97: detección de la línea de comandos`.
- Tipo: Misceláneo.
- Estado: Reparado.
- Detección en el equipo: 2026-11-28 16:43; último uso: 2026-12-22 04:33; elemento de inicio: Sí (según la alerta).
- Clasificación Norton: Muchos usuarios / Maduro / Riesgo alto.
- Mensaje de la alerta: “Hemos bloqueado el archivo powershell.exe porque estaba infectado por IDP.HELU.PSE97: detección de la línea de comandos” (captura del propietario).
- Ruta bloqueada: `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` (componente del SO, no del proyecto).

### Ejecutable afectado, procedencia y versión

- Ruta: `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`.
- FileVersion / ProductVersion: `10.0.26100.10068`.
- Tamaño: `491520` bytes.
- Modificado: 2026-11-28 04:43:40 p. m.
- SHA-256 (certutil): `95ce2acbc6cd9d7f4a22759d39a8d40fc2a53ceeecf068ef856849f0d2076961`.
- Firma Authenticode: no verificada en esta sesión porque Norton bloqueó PowerShell y no están instalados `sigcheck`/`signtool`; pendiente de verificación con `Get-AuthenticodeSignature`/SFC cuando esté disponible (no se ejecutó elevación).
- No corresponde a ningún binario del repositorio ni a artefacto distribuido por CHATSY STUDIO.

### Operación y evaluación

- La alerta apareció durante la sesión de preauditoría de NOVA (Misión 024-Q15-N), mientras el agente ejecutaba comandos de análisis (`git grep`/`git show`/consultas de solo lectura) mediante la herramienta PowerShell del entorno. Coincide con el `último uso 22/12/26 04:33`.
- Es la misma clase de detección conductual de línea de comandos registrada el 2026-12-18 (entrada previa: `powershell.exe` + `rg.exe` del proyecto + `.ps1` temporal de PowerShell).
- No se detectó afectación a archivos del repositorio, ni ejecución del producto instalado, ni mecanismo de persistencia del proyecto.
- Evaluación: **no concluida**. La evidencia disponible (binario estándar del SO en System32, alerta conductual de línea de comandos durante una sesión de agentes en tareas de desarrollo, sin verificación de firma Authenticode/SFC en esta sesión) no permite afirmar ni descartar que sea un falso positivo; se requiere verificación de integridad/firma y revisión del propietario. En la sesión Q15-N2 se continuó con `cmd.exe`/Node y no se modificó Norton.
- Acción: **no se desactivó Norton, no se modificaron sus ajustes y no se crearon exclusiones**. NOVA cambió a `cmd.exe`/Node para continuar las tareas no afectadas; el trabajo de preauditoría continuó y la limitación quedó documentada en `docs/chatsy/Q1_MISSION_024Q15_NOVA_PREAUDIT.md`.
- Si la alerta reaparece: capturar el detalle de línea de comandos/árbol de procesos y verificar la integridad del binario del SO contra la distribución oficial de Microsoft; cualquier exclusión (si el propietario la decide) debe ser específica y nunca para toda la carpeta temporal ni para PowerShell en general.

