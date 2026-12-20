# CHATSY STUDIO v0.2.1 — Aceptación del propietario (Windows x64)

- **Estado:** **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED.**
- **Objetivo:** verificar en tu equipo, con tus credenciales y datos de prueba, el candidato
  `CHATSY-STUDIO-0.2.1-win-x64-portable.zip` antes de decidir su uso interno o continuar a
  release.
- **Regla:** no envíes tus API keys, tokens, cookies, capturas con credenciales ni datos
  clínicos/personales a EXTRA, NOVA ni a ningún chat. Este documento no solicita credenciales.
- **Referencia de prueba de Command Code GOAT:** `docs/chatsy/GOAT_LIVE_SMOKE_TEST.md`.

## 1. Verificar el artefacto

1. Copia `CHATSY-STUDIO-0.2.1-win-x64-portable.zip` y `SHA256SUMS-0.2.1.txt` /
   `SHA512SUMS-0.2.1.txt` desde `dist/`.
2. En PowerShell (desde la carpeta que contiene los archivos):

   ```powershell
   Get-FileHash .\CHATSY-STUDIO-0.2.1-win-x64-portable.zip -Algorithm SHA256
   Get-Content .\SHA256SUMS-0.2.1.txt
   Get-FileHash .\CHATSY-STUDIO-0.2.1-win-x64-portable.zip -Algorithm SHA512
   Get-Content .\SHA512SUMS-0.2.1.txt
   ```

   El SHA-256 debe ser
   `20c73186c2693d803948ca27f0b09c14eaae50be098a7cd66ccb93d6ab9802ec` y el SHA-512
   `8aacdb9a07b57038ecb73dbd9ffe745025e38a76bfd9f4638ed464fd06ad5e7b02d7ca565ae8da761fcb46c251cc27264c79b0363888313d2f270493de6bfb4f`.
3. Si los hashes no coinciden, **detente** y repórtalo como `BLOCKED`.

## 2. Extraer y arrancar en una carpeta nueva

1. Extrae **todo** el ZIP en una carpeta local nueva y escribible (por ejemplo
   `C:\Pruebas\CHATSY STUDIO 0.2.1` o una letra de USB). No ejecutes desde dentro del ZIP ni
   desde una carpeta de solo lectura.
2. Ejecuta `CHATSY STUDIO.exe` desde la carpeta extraída. Debe abrir en español (es-MX) sin
   errores y crear `chatsy-data/` junto al ejecutable.
3. En la bienvenida, elige **Continuar sin configurar** (o configura lo mínimo que desees).
   No actives catálogos remotos para esta prueba.
4. Comprueba visualmente que los menús y textos en español muestran correctamente tildes, ñ,
   diéresis y signos de interrogación (por ejemplo, en Extensiones: “Los catálogos remotos
   opcionales están desactivados”, “Permitir catálogos remotos”, “Configuración → General”).
   Reporta cualquier `?` donde debería haber un acento (UNICODE-001).
5. Comprueba que no se requiere administrador, no aparece autoactualizador y que el arranque
   funciona sin conexión a Internet.

## 3. Almacén de credenciales (vault)

1. En el aviso o en **Configuración → General → Almacén de credenciales**, crea una contraseña
   maestra de prueba (mínimo 8 caracteres; no uses una contraseña real que reutilices).
2. Si tienes datos/credenciales de una versión anterior, copia primero una copia de seguridad
   de tu carpeta `chatsy-data/` y abre v0.2.1 con esa copia; verifica que la migración es
   automática y no destructiva.
3. Prueba **Bloquear**, introducir una contraseña incorrecta (debe rechazarse sin dañar el
   vault), desbloquear con la correcta y **Cambiar contraseña**.
4. Exporta un **respaldo cifrado** con una contraseña de respaldo distinta, guarda el archivo
   fuera de la carpeta portable, modifica una preferencia sensible, restaura el respaldo y
   comprueba que se revierte.
5. Recuerda: el vault **no cifra conversaciones, adjuntos, notas, conocimiento ni la SQLite
   completa**. No uses datos personales/clínicos reales en esta prueba.

## 4. Prueba real de Command Code GOAT

Sigue el procedimiento detallado de `docs/chatsy/GOAT_LIVE_SMOKE_TEST.md`. Resumen:

1. Configura **Command Code** (preset integrado) con tu API key **solo en la interfaz** y
   selecciona un modelo GOAT disponible (no pegues la key en chats, logs ni capturas).
2. En la conversación **A**, envía `Responde solo con: OK` y verifica:
   - no aparece `400 session_id_required`;
   - la solicitud se envía una sola vez y la respuesta llega en streaming;
   - no hay errores de autenticación ni cambio silencioso a otro proveedor.
3. En **A**, envía `Mi código es 4801. Confírmalo.` y luego `Ahora responde solo con la palabra MANGO`.
   Debe conservar el contexto del mismo hilo.
4. Prueba también un mensaje con acentos y Unicode, por ejemplo:
   `El médico realizó una valoración clínica. La canción del niño tenía emoción. ¡Qué magnífico día! ¿Cómo estás? ÁÉÍÓÚ áéíóú Ññ Üü. 日本語 中文 한국어 🚀🧠`
   Comprueba que se ve íntegro en el compositor, en tu mensaje y en la respuesta en streaming.
5. Cierra CHATSY STUDIO normalmente y confirma que no quedan procesos `CHATSY STUDIO.exe`.
   Vuelve a abrir el ejecutable, abre **A**, envía `¿Cuál es mi código?` y verifica que responde
   `4801` (persistencia).
6. Crea una conversación **B** nueva y envía `¿Cuál es mi código?`: **no** debe conocer el
   código 4801 de A. Cierra y reabre: A y B deben existir con historiales separados.
7. Prueba cancelar una respuesta larga con **Detener** a mitad del streaming, un error de API
   key inválida en un perfil de prueba (debe mostrar error sin cambiar de proveedor), y un
   reintento manual posterior. Revisa la UI/logs locales sin compartirlos con secretos.
8. Exporta una conversación desde el menú contextual en español (**Exportar → Exportar como
   Markdown**) y verifica que el archivo conserva acentos, ñ, ¿…? y emojis/CJK si los usaste.
9. Si deseas comprobar el encabezado técnicamente, usa la sección 4 de
   `GOAT_LIVE_SMOKE_TEST.md` con un proxy local propio; **no compartas encabezados completos ni
   la API key**. Basta reportar “encabezado presente, estable en A, distinto en B”.
10. Ten en cuenta la fecha de entrada en vigor del requisito de Command Code:
    **2026-12-23 00:00 UTC**. Si aparece `400 session_id_required` en este ZIP v0.2.1, repórtalo
    como `BLOCKED` con fecha/hora y modelo usado, sin compartir la key.

## 5. OpenCode Go y otros proveedores configurados

- Configura **OpenCode Go** (u otro proveedor que ya uses) con tus credenciales solo en la UI.
- Envía un mensaje breve con acentos/ñ y verifica respuesta, streaming, cierre y reapertura.
- Prueba al menos un proveedor local (por ejemplo Ollama/llama.cpp) si lo tienes, y revisa que
  no hay fallback silencioso entre proveedores.
- Si usas CHATSY HOME, prueba contra tu instancia local; no envíes credenciales por chat.

## 6. Segunda PC Windows, USB físicos y Norton

- **Segunda PC / VM limpia:** copia el ZIP, verifica hashes, extráelo en una carpeta nueva y
  repite al menos los pasos 2, 3, 4 (flujo básico GOAT) y 5. Anota versión de Windows y si
  Norton/antivirus mostró algún aviso.
- **USB físicos CHATSY PRIME y CHATSY LAB:** copia el ZIP o la carpeta extraída al USB, ejecuta
  desde el USB, crea/desbloquea el vault, cierra, expulsa con seguridad, vuelve a conectar en
  el mismo equipo y en otro, y verifica persistencia y cierre limpio. Anota modelo de USB,
  sistema de archivos y resultado.
- **Norton:** no desactives Norton ni crees exclusiones. Si Norton bloquea el ZIP o el
  ejecutable, **detente**, no fuerces la ejecución y documenta el caso como `BLOCKED` con
  captura, ruta, fecha/hora y hashes. El resultado de pruebas controladas locales está en
  `docs/chatsy/NORTON_DETECTIONS.md` y no garantiza otros equipos.

## 7. Qué reportar (sin secretos)

Para cada prueba, registra: fecha/hora, versión de Windows, ruta/USB, proveedor y modelo
(sin API key), PASS/FAIL, error visible, si hubo `400 session_id_required`, si el streaming se
cortó o duplicó, si los datos persistieron tras reabrir, y cualquier texto con `?` corrupto o
U+FFFD. Adjunta capturas solo si no contienen credenciales ni datos privados.

**Estados de cierre sugeridos:**

- `PASS`: todas las comprobaciones aplicables pasan.
- `PASS WITH OBSERVATIONS`: pasan, con notas de UI/red/rendimiento sin bloqueo.
- `BLOCKED`: Norton/antivirus bloquea, hashes no coinciden, `400 session_id_required` en v0.2.1
  tras la fecha de vigencia, pérdida de datos o crash reproducible.
- `LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED`: mientras no se ejecute la prueba
  real con credenciales del propietario.
