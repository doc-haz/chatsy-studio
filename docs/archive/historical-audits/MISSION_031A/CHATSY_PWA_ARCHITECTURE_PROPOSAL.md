# CHATSY WEB/PWA — PROPUESTA ARQUITECTÓNICA WEB-FIRST

**Misión:** 031-A · DIESEL · con addenda estratégicos 01 y 02
**Dictamen propuesto:** **HYBRID ARCHITECTURE RECOMMENDED**
**Nombre corto de la arquitectura:** **núcleo compartido + shell PWA propio + CHATSY SERVER headless + HOME opcional**

## 1. Decisión

CHATSY WEB puede convertirse en el cliente principal del ecosistema para el uso cotidiano de chat, historial, proveedores y trabajo remoto, **si y sólo si** se separa correctamente en tres productos coordinados:

```text
CHATSY STUDIO (Electron avanzado, local-first, portable)
        │  usa paquetes compartidos
        ▼
┌──────────────── CHATSY WEB (PWA universal) ────────────────┐
│ shell propio: chat, cuentas, responsive, offline shell, SW │
│ usa @cherrystudio/ui + chat-core + contracts compartidos   │
└──────────────────────────┬─────────────────────────────────┘
                           │ HTTPS/WSS tipado, cookies seguras
                           ▼
┌──────────────── CHATSY SERVER (headless Linux/VPS) ────────┐
│ auth/tenant gateway · cuotas · API/SSE · files · TASTE     │
│ CHATSY core: data, AI, provider registry, Pi/ACP, MCP      │
│ sandbox workers por usuario/sesión (sin Electron)          │
└──────────────────────────┬─────────────────────────────────┘
                 opcional │ privado autenticado
                           ▼
                  CHATSY HOME (inferencia local)
             apagado ⇒ providers externos siguen vivos
```

No es una PWA que “ejecuta el renderer Electron con un shim”. No es una app que exige CHATSY HOME. No es un fork de la app móvil nativa. No es un Studio con ventana oculta en un VPS. Es una **arquitectura híbrida web-first** dentro de la cual:

- **STUDIO** sigue siendo un cliente avanzado local, portable y funcional sin cuenta ni red;
- **WEB** es un cliente universal instalable, independiente de STUDIO/HOME, respaldado por SERVER;
- **SERVER** es un producto headless nuevo que reutiliza la lógica de negocio y contratos de CHATSY, sin Electron/Chromium obligatorio;
- **HOME** es un provider opcional de inferencia local.

## 2. Por qué esta y no otra alternativa

| Alternativa | Evidencia que la descarta/limita | Decisión |
|---|---|---|
| **A. Compilar renderer existente** | 2,515 archivos productivos del renderer; 335 con `ipcApi`, 845 llamadas, 481 rutas IPC literales; 49 usan `window.api`. Upstream web-core necesitó ~4k líneas y aun así deshabilitó features; PRs cerrados sin merge | NO como producto completo; sí reutilizar piezas |
| **B. Núcleo compartido** | Paquetes UI/iaCore/registry tienen 0 imports Electron; contratos shared 0; es la base correcta | Sí, pero no resuelve por sí solo auth/server/PWA shell |
| **C. Cliente web ligero aislado** | Menos deuda técnica en UI, pero duplicar chat/composer/render/markdown/modelos y divergir de Studio; no satisface paridad ni web-first | Sólo como prototipo de descubrimiento, no como producto |
| **D. Remote Device/Phone Remote** | Funciona LAN/VPN/self-hosted sin Cherry Cloud, pero requiere CHATSY Studio encendido; protocolo `agent`+`configuration`; sin cuentas multiusuario ni chat/history completo; doc oficial lo dice expresamente | Complemento opcional; no arquitectura principal |
| **E. Híbrida** | Combina B (núcleo reusable), shell web D específico y SERVER C independiente; deja STUDIO local intacto y agrega D como acceso remoto a Work | **RECOMENDADA** |

No se recomienda “DIRECT RENDERER REUSE” ni “LIGHTWEIGHT PWA” como estrategia única. El dictamen es **HYBRID ARCHITECTURE RECOMMENDED** bajo la condición de que el backend sea el nuevo CHATSY SERVER y no CHATSY STUDIO/HOME.

## 3. Fronteras y responsabilidades

### 3.1 Paquetes compartidos (una sola fuente de verdad)

1. **`@cherrystudio/ui` / tokens / iconos / theme** — hoy 1,891 archivos prod., sin Electron/Node. Reutilizar en STUDIO, WEB y, si aplica, app móvil.
2. **`@cherrystudio/provider-registry` y `@cherrystudio/ai-core`** — catálogo y adaptadores; reutilizar en SERVER; en WEB sólo datos/capabilities, nunca credenciales.
3. **`@cherrystudio/file-preview`, `gen-ui-protocol`, `remote-protocol/transport`** — renderizadores/contratos; reutilizar con revisión de CSP.
4. **Nuevo `chat-core` web-neutral (propuesto)** — componentes de conversación, composer, lista de modelos, mensajes, render Markdown/LaTeX/código, estado de runs. Se obtiene extrayendo la lógica de negocio del renderer actual, con dependencias inyectadas: `ChatTransport`, `ModelsSource`, `SessionStore`, `UploadPort`. **No usa `window.api` ni `ipcRenderer`.**
5. **Contratos `src/shared`** — tipos/Zod de datos, IPC y eventos; la capa HTTP puede generar tipos a partir de ellos, no reexportar los handlers privilegiados.

**Regla de fork:** STUDIO y WEB importan `chat-core` y UI desde el mismo workspace. Si un arreglo afecta a ambos, se hace en el paquete compartido y se prueban ambos clientes. No se copian carpetas `renderer/components/chat` a una app nueva.

### 3.2 CHATSY WEB (PWA)

- Shell propio responsive (móvil primero, pero usable en escritorio): sidebar/rail adaptativa, chat, selector de modelo, cuenta, adjuntos, búsqueda, historial, ajustes mínimos.
- **Cliente HTTP/RPC tipado** hacia `/api/v1` y stream SSE/WebSocket. No un bridge genérico `ipcApi` ni exports de `window.api`.
- **Service Worker:** precache versionado del app shell, cache runtime de assets con hashes; no cachear por defecto contenido sensible. No almacenar tokens de proveedor; cookie de sesión `HttpOnly`, `Secure`, `SameSite`; CSRF para mutaciones.
- **Actualizaciones:** consultar versión, avisar “nueva versión disponible”, `skipWaiting` coordinado y recarga. Mantener compatibilidad de al menos una versión de cliente con el API; el servidor nunca rompe contratos sin ventana de migración.
- **Reconexión:** reconectar SSE/WebSocket con backoff y `Last-Event-ID`/cursor de run. El run pertenece al SERVER; cerrar/suspender la PWA no cancela la generación. Mostrar “sin conexión” por fallo real de red/SSE, no por `navigator.onLine` solamente.
- **Instalación:** manifest, iconos adaptativos, maskable 512, `display: standalone`, theme-color, safe areas, `viewport-fit=cover`, orientación flexible, botones táctiles ≥44px, `font-size:16px` en inputs, `visualViewport` para teclado virtual. Pruebas reales en Safari/iPadOS y Chrome/Android; no prometer uniformidad.
- **Límites mobile:** iOS instala manualmente (Compartir→Añadir a pantalla de inicio), sin `beforeinstallprompt`; WebKit no es Chromium. En segundo plano se suspende JS/red; el servidor conserva el run. Sin background daemon en la PWA. Notificaciones push sólo si el usuario las concede y el dispositivo las soporta; no son requisito del MVP.
- **Funcionamiento offline:** shell PWA y composición de draft; lectura cacheada sólo si el usuario lo habilita. No puede ejecutar agentes remotos, llamar a las API keys del SERVER ni inferencia local real offline. La app completa offline sigue siendo STUDIO + proveedor local + HOME.

### 3.3 CHATSY SERVER (headless)

Ver el detalle de extracción, host, ARM64, auth y contenedores en [CHATSY_SERVER_HOSTING_AND_HEADLESS_ARCHITECTURE.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_SERVER_HOSTING_AND_HEADLESS_ARCHITECTURE.md>). Resumen:

- Node 24 LTS headless (sin Electron/Chromium), Docker/Compose; imágenes multi-arquitectura amd64/arm64.
- Control plane HTTP(s) con: auth multiusuario, sesiones revocables, cuotas, endpoints de chat/modelos/historial/archivos, SSE/WebSocket de eventos, backups y auditoría.
- **No** importar `src/main` sin adaptar: `credentials`, `DbService`, `Path`, logger y `application` dependen de Electron. Extraer `server-core` de servicios puros/portables; preferir per-tenant single-user runtime (SQLite propia y filesystem propio) antes que reescribir cientos de tablas con `tenant_id`.
- Providers y claves sólo en servidor; Vault existente/`vaultCore` con custodia de clave adaptada al servidor, sin crear un segundo formato.
- Streaming y cancelación ejecutados en servidor; API de idempotencia de envío.
- Web Push/jobs programados no requieren que la PWA esté abierta; el servidor es el dueño.

### 3.4 CHATSY STUDIO (cliente avanzado)

- Sigue siendo Electron, portable, con su modo local completo sin cuenta obligatoria.
- No se eliminan capacidades existentes (terminal local, CPU/GPU, archivos, agentes, updater, computer-use, etc.).
- Usa `chat-core`/UI compartidos cuando no le obliguen a perder función. Su preload `api` sigue siendo interno del cliente Electron; no se reutiliza como API de red.
- Puede opcionalmente agregar una cuenta CHATSY SERVER para sync/consumo, pero no pierde el modo 100% local por defecto.

### 3.5 CHATSY HOME / proveedor opcional

- Se registra en SERVER como provider OpenAI-compatible remoto con allowlist/URL y credencial específica (por usuario/tenant); no se asume acceso a la LAN del teléfono.
- Requiere conexión privada autenticada (p. ej. WireGuard/Tailscale/otro túnel); el SERVER lo enruta a través de esa red o proxy, con outbound allowlist. Se cifra/aísla la credencial.
- Si está apagado o sin ruta: la UI marca el provider “no disponible”, no hace fallback automático a proveedor externo con datos sensibles; el usuario elige otro modelo/provider.
- No se debe confundir `CHATSY HOME` (provider) con CHATSY SERVER. El servidor no importa código de HOME; sólo HTTP compatible.

## 4. Protocolo WEB↔SERVER mínimo

- Autenticación: usuario/contraseña con Argon2id y opcional WebAuthn/passkeys; sesiones con cookie `HttpOnly` + rotación; endpoint de logout/revocación por dispositivo. Para dos cuentas familiares es suficiente; no compartir cookie/contraseña.
- Roles: `owner/admin` (COMMAND) y `member` (hijo) con allowlists: modelos, providers, tools, MCP, Skills, Work, cuotas y retención. Por defecto `member` sin Work/terminal; no sólo ocultar botones: negar en el API.
- Endpoints tipados de alto nivel: `/api/v1/me`, `/conversations`, `/messages`, `/runs`, `/models`, `/attachments`, `/shares`, `/usage`; SSE para delta/status/aprobaciones. **No** exponer `/execute_shell`, `/vault/get`, ni un genérico `ipc`.
- `fetch`/stream con `Origin` exacto, CSRF token en mutaciones, `Content-Security-Policy` restrictiva, HSTS, `X-Content-Type-Options`, `Referrer-Policy`; CORS solo si el dominio está permitido, no wildcard.
- Subida de archivos: límite y cuarentena, MIME sniff, antivirus/parseo, no ejecutar uploads; sirve por IDs autorizados, no por `file://` ni paths arbitrarios.
- Logs: IDs/uso, no prompts clínicos, tokens ni contenido de Vault por defecto; retención configurable; fila de auditoría por acceso administrativo.

## 5. Aislamiento y multiusuario (COMMAND + hijo)

**Diseño mínimo viable de aislamiento: una identidad de tenant = un namespace de datos + una DB SQLite/per-tenant + un volumen de archivos + secretos propios.** Para dos usuarios, un proceso runtime por tenant o un contenedor worker por sesión es aceptable; no introducir `tenant_id` en todas las tablas de golpe.

- **Datos:** conversaciones, proyectos, archivos, memoria, TASTE, preferencias, cuotas, permisos, sesiones y credenciales se filtran/poseen por tenant. Padre e hijo no comparten DB/Vault/filesystem. La administración parental es una interfaz del owner sobre el tenant hijo (cuotas, toggles) con auditoría; no impersonación silenciosa.
- **Agentes:** ejecución en contenedores unprivileged por sesión, rootfs de sólo lectura donde sea posible, usuario sin root, sin Docker socket, seccomp/AppArmor, red por defecto denegada con allowlist/proxy de providers, cgroups v2 de CPU/RAM/PIDs/ephemeral storage; workspace y HOME del agente separados y persistentes por tenant. No reutilizar el mismo `HOME`/config/cache de CLI entre usuarios (Codex/OpenCode/Vibe pueden guardar auth/sesiones en su home).
- **Cuotas:** CPU/RAM/disco/PIDs por worker, número de sesiones simultáneas, cuota de tokens/coste por usuario/día, retención, adjuntos y backups. Matar/conservar workers por inactividad con recuperación de estado.
- **Revocación:** revocar sesión borra cookies/tokens; cerrar todos los SSE/WS; termina workers y secretos efímeros; el Vault del usuario se bloquea.
- **Terminal/Work:** deshabilitado por defecto en hijo; si se autoriza, terminal limitada al contenedor del proyecto, no host. Nunca IPC privilegiado, Vault, filesystem del host ni agentes directos a Internet.
- **Clínico:** nada de conversaciones/archivos clínicos en logs, analytics, prompts de terceros sin acción explícita; backups cifrados, restauración probada, borrado y retención. Si un provider externo no tiene garantías adecuadas, el administrador debe poder bloquearlo por usuario. La auditoría no declara cumplimiento regulatorio.

## 6. Actualizaciones, sincronización y continuidad

- **Servidor:** imagen/artefacto versionado, migraciones de BD transaccionales, health checks, despliegue blue/green o rolling pequeño; backup previo obligatorio; rollback a imagen anterior; contratos `/api/v1`.
- **Web:** service worker versionado, cache cleanup, aviso de nueva versión y `updateNow`; nunca servir JS de una versión con API incompatible; fallback de lectura offline sólo al shell.
- **Studio:** updater propio independiente; sincroniza únicamente si usuario lo activa. No depende de SERVER para funcionar.
- **CHATSY HOME:** independiente; upgrade/fallo no bloquea SERVER ni WEB; provider health y timeout.

## 7. Condiciones de ida y decisiones pendientes

1. Aprobar explícitamente que CHATSY SERVER es un producto nuevo headless (no Electron) y que CHATSY WEB será cliente principal de conversaciones; esto no implica apagar Studio.
2. Aprobar la extracción por etapas de `chat-core`; no portar el renderer desktop completo.
3. Aprobar el aislamiento por tenant/per-user container y el rol sin Work por defecto para la cuenta hijo.
4. Aprobar TASTE **sólo después** de resolver su modelo de propietario único/criptografía local; no incluirlo en MVP.
5. No adoptar Oracle Always Free como único hosting sin backup/export y aceptación del riesgo de capacidad/reclamación (ver doc hosting).
6. Cualquier agente CLI (Codex/OpenCode/Vibe/Command Code) requiere revisión individual de licencia, términos, auth y ARM64 antes de habilitarse.

**Dictamen:** **HYBRID ARCHITECTURE RECOMMENDED**, con las condiciones anteriores. CHATSY WEB puede aspirar a cliente principal web-first; no es todavía un reemplazo de paridad del STUDIO en ejecución local/Work/TASTE.
