# CHATSY STUDIO — Changelog

## 0.1.2 — 2026-12-19

Actualización de seguridad, privacidad, estabilidad e independencia.

### Seguridad y privacidad

- Importación de avatar por URL endurecida contra SSRF, DNS rebinding, redirecciones no validadas, respuestas sobresaturadas y contenido falso: solo destinos públicos, límite de bytes en streaming y validación real de imagen antes de almacenar.
- Consentimiento de privacidad explícito en instalaciones nuevas: la casilla de la bienvenida inicia desmarcada y no se registra `policy_version` sin acción afirmativa; un consentimiento válido previo se conserva y no se renueva automáticamente.
- La preferencia de corrector ortográfico se aplica también a las particiones de webviews restringidas y `persist:webview`, evitando la descarga automática de diccionarios de Chromium cuando el corrector está desactivado.
- Monitoreo del paquete en vivo sin solicitudes externas automáticas al arrancar (0 conexiones remotas y 0 diccionarios descargados en 42 s).

### Independencia de Cherry Cloud/CherryAI y servicios heredados

- Cherry Cloud y CherryAI quedan aislados y deshabilitados por defecto: eliminada la dependencia `@cherryinternal/accounts-portal`; servicios `CherryCloudService`, notificaciones y relay oficial fuera del registro; proveedores gestionados fallan con `ModelUnavailableError`; inicio de sesión, planes, cuotas, suscripciones, ofertas y cuotas de UI quedan inertes.
- `cherry-cloud` deja de procesarse como deep link y `cherrystudio://` deja de registrarse en el sistema operativo y en el paquete Linux; solo se registra `chatsy://` (el alias heredado se acepta únicamente si llega por argv).
- Actualizador y catálogo remotos heredados desactivados: URL de historial en dominio `.invalid`, endpoints integrados vacíos, actualizador de catálogo condicionado a bandera, `publish: []` y `--publish never` en scripts, `app-update.yml` eliminado tras empaquetar y `release-history.json` excluido del paquete.
- Anuncios oficiales deshabilitados por defecto en perfiles nuevos y desactivados en perfiles heredados mediante `ChatsyOfficialAnnouncementDisableSeeder`.
- Provisión automática de runtimes (PowerShell/Claude Code) desactivada por defecto (`CHATSY_AUTO_RUNTIME_PROVISIONING_ENABLED = false`).
- Se retiró el puente de actualización legacy de Cherry Studio del arranque; se conserva la recuperación local de bandeja para portables interrumpidos.
- Región y edición resueltas localmente por locale del sistema, sin consultas a servicios Cherry; `ui.model_selector.cherryai_pinned` por defecto `false`.

### Modelos, identidad y empaquetado

- Eliminados fallbacks residuales a CherryAI en nombres automáticos y migrados modelos de agentes; defaults independientes por categoría sin cascada ni fallback remoto; limpieza de cadenas visibles heredadas.
- Metadatos propios de CHATSY STUDIO en `package.json` y ejecutables: `name: chatsy-studio`, versión `0.1.2`, autor/descripción/homepage/licencia y copyright CHATSY; `CHATSY_VERSION` actualizada a `0.1.2`.
- Nuevo check `pnpm chatsy:artifacts:check` para verificar aislamiento del paquete (marcadores prohibidos, metadatos y recursos).

### Validación

- `pnpm build` completo y typecheck node/web: OK; 698 pruebas en 24 archivos de la misión y 37 de `WebviewService`: todas en verde.
- `pnpm chatsy:artifacts:check`: OK (20,099 entradas en `app.asar`, 4,553 archivos de texto, 14 marcadores prohibidos ausentes); sin `app-update.yml`, `release-history.json` ni `@cherryinternal/accounts-portal` en el paquete.
- Pruebas en vivo Windows x64 (unpacked y portable): bienvenida es-MX con privacidad desmarcada; perfil nuevo con defaults `null`, anuncios oficiales y actualizaciones en `false`; perfil existente conserva datos personales/avatar y migra defaults; avatar URL bloqueado contra loopback/metadatos; duplicado de conversación funcional.
- Artefactos Windows x64 0.1.2 regenerados con hashes en `dist/SHA256SUMS.txt`; instalador, portable y `win-unpacked` con metadatos CHATSY STUDIO.

### Pendientes conocidos

- Artefactos Windows x64 sin firma Authenticode (`NotSigned`); verificar SHA-256 antes de ejecutar.
- Validación real en Linux x64 (Ubuntu/ROG Ally X) pendiente según `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md`; no se declara Linux validado.
- Instalación/desinstalación/actualización en VM limpia Windows y pruebas en vivo de proveedores con credenciales del propietario pendientes.
- Riesgos heredados de seguridad (A-06) documentados en `docs/chatsy/SECURITY.md`; observaciones menores B-01/B-02 (límite de UI del idioma preferido y endurecimiento del contexto de perfil) permanecen abiertas.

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
