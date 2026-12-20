# CHATSY STUDIO — Prueba de humo en vivo de Command Code GOAT (acción del propietario)

- **Fecha de elaboración:** 2026-12-20 (MISIÓN 009, NOVA).
- **Estado actual:** **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED.**
- **Motivo:** el requisito del proveedor Command Code exige el encabezado `CommandCode-Session-Id`
  (estable por conversación, 1–256 caracteres ASCII imprimibles) en los tres endpoints del
  Provider API (`/provider/v1/chat/completions`, `/provider/v1/responses`,
  `/provider/v1/messages`). El proveedor aplica el rechazo `HTTP 400 session_id_required` desde el
  **2026-12-23 00:00 UTC**. NOVA no tiene credenciales reales y no debe recibirlas; esta prueba la
  ejecuta el propietario en su equipo.

> **Importante — build a usar:** el ZIP oficial `v0.2.0` **no incluye** el HOTFIX-001 (sus cambios
> quedaron sin confirmar cuando EXTRA empaquetó 0.2.0; se integran en el candidato v0.2.1). Para
> esta prueba usa un paquete **posterior a MISIÓN 010 que contenga el HOTFIX-001** (v0.2.1
> empaquetado por EXTRA) o una ejecución desde la fuente en la rama `chatsy-development` con el
> commit de integración de M009. Si pruebas con el ZIP v0.2.0, espera `400 session_id_required`
> a partir de la fecha de entrada en vigor y no sirve para validar el hotfix.

## 1. Seguridad y reglas

- **No compartas tu API key de Command Code** con NOVA ni con nadie; no la pegues en chats,
  capturas, documentos ni logs.
- No desactives Norton/antivirus ni crees exclusiones; si el antivirus bloquea el ZIP, detente y
  repórtalo como `BLOCKED`.
- Usa una carpeta/perfil **nuevo** de prueba (idealmente una copia del ZIP extraído en una ruta
  local; evita datos personales o clínicos en este perfil).
- No hagas push ni publiques resultados; esta validación es local.
- Si necesitas inspeccionar tráfico (paso opcional §4), hazlo solo en tu equipo y **no compartas
  encabezados completos** (contienen la API key).

## 2. Preparación

1. **Verificar integridad del paquete v0.2.1** (cuando EXTRA lo emita):
   ```powershell
   Get-FileHash -Algorithm SHA256 -LiteralPath "dist\CHATSY-STUDIO-0.2.1-win-x64-portable.zip"
   Get-Content "dist\SHA256SUMS-0.2.1.txt"
   ```
   El hash debe coincidir. (Opcional: `Get-FileHash -Algorithm SHA512` contra
   `SHA512SUMS-0.2.1.txt`.)
2. **Extraer el ZIP** en una carpeta local escribible (se recomienda una ruta con espacios, p. ej.
   `C:\Pruebas\CHATSY STUDIO 0.2.1`). No ejecutes desde `%TEMP%`.
3. **Abrir la aplicación** desde la carpeta extraída (perfil nuevo). Aceptar la bienvenida sin
   configurar nada más. No habilitar catálogos remotos.
4. **Configurar Command Code GOAT:**
   - Abrir Configuración → Proveedores (o el flujo de proveedores de CHATSY) → **Command Code**
     (preset integrado `commandcode`).
   - Introducir tu API key de Command Code GOAT **solo en la interfaz** y guardar.
   - Seleccionar un modelo de chat disponible de Command Code para las pruebas.
   - Criterio: el proveedor aparece configurado y el modelo es seleccionable sin errores.

## 3. Procedimiento de prueba (10 comprobaciones)

Marca cada paso como PASS/FAIL y anota la hora y cualquier mensaje de error **sin credenciales**.

| # | Comprobación | Acción | Resultado esperado |
|---|---|---|---|
| 1 | Configuración de Command Code GOAT | Guardar proveedor y modelo (paso 2.4) | Proveedor y modelo visibles, sin error de configuración |
| 2 | Autenticación correcta | Enviar un mensaje breve de prueba (paso 3) | Respuesta válida; si aparece 401/403, revisar key/plan y registrar (no debe cambiar solo a otro proveedor) |
| 3 | Envío de solicitud breve | En la conversación **A**, enviar: `Responde solo con: OK` | La solicitud se envía una sola vez; no hay `400 session_id_required` |
| 4 | Recepción de streaming | Observar la respuesta mientras aparece | El texto se muestra en streaming hasta completarse; sin errores ni mensajes duplicados |
| 5 | Continuidad de la misma conversación | En **A**, enviar: `Mi código es 4801. Confírmalo.` y luego `Ahora responde solo con la palabra MANGO` | Ambas respuestas continúan el mismo hilo A; la segunda respeta el contexto |
| 6 | Cierre completo de CHATSY STUDIO | Cerrar la ventana normalmente y confirmar en el Administrador de tareas que `CHATSY STUDIO.exe` terminó (sin procesos residuales) | La aplicación se cierra limpia (código 0, sin forzar) |
| 7 | Reapertura y continuación | Volver a abrir el ejecutable de la misma carpeta; abrir la conversación **A**; enviar: `¿Cuál es mi código?` | La conversación A conserva su historial y responde `4801` (continuidad tras reabrir) |
| 8 | Conversación independiente | Crear una conversación **B** nueva; enviar: `¿Cuál es mi código?` y luego un mensaje breve cualquiera | En B **no** aparece el código 4801 (sin contaminación cruzada); B responde de forma independiente |
| 9 | Independencia tras reabrir | Cerrar completamente CHATSY STUDIO y volver a abrirlo; revisar A y B | Ambas conversaciones existen, con historiales separados; B no muestra contenido de A |
| 10 | Ausencia de errores, duplicaciones o secretos | Revisar la UI y (si aplica) logs locales sin publicarlos | Sin `400 session_id_required`; sin mensajes duplicados; sin API key visible en pantalla, errores ni capturas |

### Comprobaciones adicionales recomendadas (cancelación y errores)

- **Cancelación:** pedir una respuesta larga (p. ej. `Escribe 500 palabras sobre el mar`) y pulsar
  **Detener** a mitad del streaming. Esperado: el streaming se detiene, la app no se cuelga y un
  mensaje nuevo posterior funciona; no hay solicitudes duplicadas.
- **Error de autenticación:** si por error la API key es inválida (p. ej. en un perfil de prueba),
  la app debe mostrar un error de autenticación y **no** debe cambiar en silencio a otro proveedor.
- **Límite/rate limit o 5xx:** si ocurre 429 o 5xx, debe mostrarse un error controlado; un reintento
  manual posterior debe funcionar; sin crash ni bucle de reintentos descontrolado.
- **Timeout/desconexión:** si deseas probarlo, desconecta brevemente la red durante una solicitud;
  debe mostrarse un error controlado, sin fallback silencioso; al reconectar, reintenta manualmente.

## 4. Verificación técnica opcional del encabezado (solo propietario, avanzado)

Si deseas confirmar que el encabezado se envía correctamente sin compartir tu key:

1. En tu equipo, configura temporalmente un proxy HTTP local de inspección (p. ej. Fiddler o
   mitmproxy en `127.0.0.1`) y apunta el proxy de CHATSY a él (Configuración → Proxy → modo
   personalizado) o usa una herramienta que capture el tráfico de tu propia máquina.
2. Realiza el paso 3 en la conversación A y el paso 8 en B.
3. Verifica en las solicitudes a `api.commandcode.ai/provider/v1/...`:
   - Existe el encabezado `CommandCode-Session-Id` en cada solicitud.
   - El valor de A es el mismo en todas las solicitudes de A (y sobrevive al cierre/reapertura).
   - El valor de B es distinto del de A.
   - El valor cumple ASCII imprimible de 1–256 caracteres (`^[!-~]{1,256}$`).
4. **No compartas** los encabezados completos ni la API key; para el reporte basta indicar
   “encabezado presente/ausente y estable/distinto entre conversaciones”.

## 5. Criterios de aceptación y de parada

- **PASS:** los 10 pasos de §3 pasan en la fecha de la prueba, sin `400 session_id_required`, con
  continuidad tras reabrir, sin contaminación entre conversaciones, sin duplicaciones y sin
  exposición de secretos (y, si se ejecutó, el encabezado cumple §4).
- **FAIL / BLOCKED (detener y reportar):**
  - Aparece `400 session_id_required` (el paquete sin hotfix, un proveedor derivado sin preset
    `commandcode`, o un fallo de integración).
  - La app cae en un fallback silencioso a otro proveedor.
  - Un error deja la aplicación colgada o duplica envíos.
  - Se expone la API key en pantalla, logs o errores.
  En cualquier caso, detente, captura el mensaje de error exacto (sin credenciales), indica
  versión/hash del ZIP y repórtalo como `BLOCKED`.

## 6. Registro de resultados para el propietario

Rellena y conserva este bloque (sin secretos):

```text
Fecha y hora:
Build probado: CHATSY STUDIO v0.2.1 (o commit si es desde fuente)
SHA-256 del ZIP / commit:
Windows (edición/versión) y equipo:
Modelo Command Code GOAT usado:
Paso 1  (configuración):        PASS / FAIL
Paso 2  (autenticación):        PASS / FAIL
Paso 3  (solicitud breve):      PASS / FAIL
Paso 4  (streaming):            PASS / FAIL
Paso 5  (continuidad):          PASS / FAIL
Paso 6  (cierre completo):      PASS / FAIL
Paso 7  (reapertura/continuación): PASS / FAIL
Paso 8  (conversación independiente): PASS / FAIL
Paso 9  (independencia tras reabrir): PASS / FAIL
Paso 10 (sin errores/duplicados/secretos): PASS / FAIL
Cancelación:                    PASS / FAIL / no probado
Errores HTTP observados:        (p. ej. ninguno / 429 a las HH:MM)
Notas (sin API key ni contenido sensible):
```

## 7. Cómo reportar

- Comparte únicamente el bloque anterior y, si aplica, capturas con la API key **oculta**.
- Si un paso falla, incluye: paso, hora, versión/hash del paquete, mensaje de error exacto (sin
  credenciales) y si el error se repite.
- El resultado del propietario es el único que cierra la validación en vivo; hasta entonces el
  estado permanece **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED**.
