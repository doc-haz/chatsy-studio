# CHATSY STUDIO — Changelog

## 0.1.1 — 2026-12-19

Actualización de identidad y personalización de CHATSY STUDIO.

### Identidad y bienvenida

- Asistentes integrados renombrados a CHATSY Assistant, CHATSY Support y CHATSY Doctor, con avatares oficiales CHATSY; los valores heredados se migran sin sobrescribir personalizaciones.
- Nueva pantalla de bienvenida con tres opciones: Conectar con CHATSY HOME, Configurar proveedores de IA y Continuar sin configurar. CherryIN deja de ser el mecanismo principal; el aviso de privacidad es local y no enlaza políticas de terceros.

### Perfil personal y avatares

- Información personal ampliada con campos opcionales (apellidos, apodo, nombre de usuario, profesión, acerca de mí, preferencias, instrucciones personalizadas, idioma preferido, zona horaria, formato regional y tono/extensión/estilo de respuestas).
- Avatar con iconos CHATSY, emoji, carga desde archivo con recorte, importación desde URL validada y almacenada localmente, pegado desde portapapeles y restablecimiento.
- Uso del perfil como contexto de IA opcional (desactivado por defecto); solo se envía cuando el usuario lo habilita.

### Proveedores y modelos

- CHATSY HOME queda preconfigurado como proveedor compatible con OpenAI API, editable y con visibilidad preferente junto con Command Code, OpenCode y proveedores locales.
- Eliminada la dependencia predeterminada de CherryAI; los modelos predeterminados quedan vacíos hasta que el usuario los elija. Se añaden defaults independientes para conversación, respuestas rápidas, razonamiento, programación, traducción, visión, embeddings y generación de imágenes; los defaults locales de voz se conservan.
- CherryIN/CherryAI permanecen como proveedores opcionales cuando el usuario los configure; sin promoción de suscripciones.

### Traductor y localización

- Español de México añadido como idioma independiente de traducción con bandera de México, destino inicial es-MX, detección automática de origen y conservación de Español de España, demás idiomas y preferencias guardadas.
- Limpieza terminológica es-MX (Agregar, Haz clic, Ingresa, endpoint, generación de imágenes, Configuración general, Acerca de CHATSY STUDIO) y validaciones automáticas.

### Experiencia y documentación

- Acción para duplicar conversaciones desde el menú contextual.
- Funcionalidades existentes y elementos arquitectónicos diferidos documentados en `docs/chatsy/UX_FEATURES_V011.md`.

### Validación

- Build, typecheck y verificación de identidad es-MX en verde; pruebas de onboarding, perfil/avatar, migración segura de perfiles existentes y arranque sin cuenta Cherry con CHATSY HOME desconectado ejecutadas sobre el paquete Windows x64.
- Artefactos Windows x64 0.1.1 (instalador y portable) regenerados localmente con hashes registrados en `dist/SHA256SUMS.txt`; Linux x64 y pruebas en vivo de proveedores siguen pendientes.

### Pendientes conocidos

- Artefactos Windows x64 sin firma Authenticode (`NotSigned`); verificar SHA-256 antes de ejecutar.
- Validación real en Linux x64 (Ubuntu/ROG Ally X) pendiente según `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md`.
- Pruebas en vivo de proveedores requieren credenciales del propietario fuera del repositorio.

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
