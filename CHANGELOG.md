# CHATSY STUDIO — Changelog

## 0.1.0 — 2026-12-17

Primera versión de CHATSY STUDIO basada en Cherry Studio 2.2.8 (referencia upstream).

### Identidad y marca

- Nombre visible CHATSY STUDIO, versión de producto 0.1.0 y versión upstream de referencia separada.
- Identidad de aplicación independiente (`com.chatsy.studio`), directorio de datos propio (`ChatsyStudio`, `~/.chatsy-studio`), ejecutable/instalador propios y protocolo `chatsy://` (se conserva `cherrystudio://` para callbacks oficiales de autenticación).
- Identidad visual oficial CHATSY aplicada en Windows, Linux, web/PWA, recursos Android y bandeja del sistema (iconos a color y variantes monocromáticas).

### Localización

- Localización completa al español de México (`es-MX`) como idioma predeterminado en instalaciones nuevas; `en-US` y todos los idiomas originales se conservan.
- Preferencia configurable de idioma de respuesta de asistentes con `Español de México` por defecto.
- Formatos regionales de México mediante `es-MX` en fechas, horas y números; día de la semana/mes con locale `es-mx`.
- Script `pnpm chatsy:i18n:check` para detectar cadenas nuevas o faltantes después de actualizaciones de upstream.

### Retirada comercial

- Eliminados botones, recordatorios y promociones de suscripción/planes de pago de Cherry Studio.
- Desactivada la adopción automática de modelos por defecto de planes comerciales.
- Se conservan proveedores externos, suscripciones a feeds de Skills, cuota genérica, autenticación oficial, acceso remoto directo y CherryAI gratuito cuando aplique.

### Seguridad inicial

- Actualizaciones automáticas de Cherry Studio deshabilitadas y feed de actualizaciones de Cherry eliminado del empaquetado.
- Telemetría/reportes a Cherry (Sentry, Analytics, ErrorReporting) deshabilitados en producción; crash reporter solo local.
- Redacción de claves sensibles (`apiKey`, `token`, `secret`, etc.) en logs de archivo.
- Detecciones de antivirus/Norton documentadas en `docs/chatsy/NORTON_DETECTIONS.md`; sin desactivar protecciones ni crear exclusiones generales.

### Proveedores y agentes

- Proveedores existentes conservados (70 en el registro; 43 con endpoints OpenAI-compatible).
- Command Code (API OpenAI-compatible/Anthropic/Responses y agente ACP `command-code`) y OpenCode (API con 67 modelos y paquete ACP) disponibles mediante los adaptadores existentes.
- Proveedores personalizados OpenAI-compatible y validación de URL disponibles para conectar CHATSY HOME sin modificar ese servicio.

### Pendientes conocidos

- Las pruebas en vivo con credenciales del propietario (CHATSY HOME, Command Code, OpenCode) deben ejecutarse fuera del repositorio y documentarse.
- Los paquetes Linux x64 (AppImage, DEB, RPM) se preparan con el pipeline existente, pero no se declaran validados hasta ejecutar pruebas reales en Ubuntu (ROG Ally X).
- El helper nativo `prepare:system-speech` requiere el componente ATL de Visual Studio Build Tools en Windows; sin ese componente el empaquetado Windows puede requerir instalarlo.
- Riesgos heredados de seguridad documentados en `docs/chatsy/SECURITY.md`.
