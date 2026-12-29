# CHATSY WEB/PWA — ROADMAP DE IMPLEMENTACIÓN PROPUESTO

**Misión:** 031-A · DIESEL · addenda 01/02
**Naturaleza:** propuesta read-only; no se ha iniciado implementación.
**Regla:** no se asignan versiones ni fechas de release; P0–P6 son gates técnicos. El roadmap aprobado de STUDIO no se altera.

## 1. Estrategia

Adoptar **arquitectura híbrida web-first**: CHATSY WEB como cliente principal para el uso conectado; CHATSY STUDIO sigue siendo el cliente avanzado local/portable; CHATSY SERVER headless es independiente; CHATSY HOME es un provider opcional.

Secuencia propuesta (modifica P2/P3 del enunciado porque el addendum 02 exige que WEB no dependa de STUDIO):

```mermaid
flowchart LR
 P0["P0 · Espigas de viabilidad\nARM64·Docker·PWA-Safari·extracción"] --> P1["P1 · Núcleo web compartido\nUI·contratos·chat-core"]
 P1 --> P2["P2 · CHATSY SERVER + auth\nSQLite/tenant·streams·backup"]
 P2 --> P3["P3 · PWA de conversaciones\nMVP tableta"]
 P3 --> P4["P4 · Historial/memoria\nTASTE posterior"]
 P4 --> P5["P5 · Capacidades avanzadas\nWork·MCP·agents"]
 P5 --> P6["P6 · Validación multiplataforma\ny seguridad"]
 P3 -. "WEB independiente" .-> P6
```

**MVP mínimo en tableta real:** P0–P3 aprobados y ejecutados: login multiusuario, catálogo de modelos del servidor, chat en streaming con cancelar/reconectar, historial básico central, PWA instalable/offline shell y un provider externo configurado por el usuario. No requiere HOME, Work, TASTE, voz, cámara, MCP ni generación de imágenes.

## 2. Resumen de fases

| Fase | Resultado | Depende | ¿MVP? |
|---|---|---|---|
| P0 | Evidencia de plataforma y arquitectura; ADR/decisiones | — | Gate previo |
| P1 | Paquetes compartidos UI/contratos/chat-core y cliente de transporte web | P0 | Sí |
| P2 | CHATSY SERVER Node headless, auth/tenant, persistencia central y streams | P1 | Sí |
| P3 | PWA de conversaciones instalable; pruebas reales | P2 | Sí |
| P4 | Historial/búsqueda/proyectos/memoria; TASTE re-diseñado | P3 | Post-MVP |
| P5 | CHATSY WORK remoto, MCP/Skills, archivos/imágenes, notificaciones/voz | P3/P4 | Post-MVP |
| P6 | Certificación multiplataforma, seguridad y operación | fases aplicables | Gate de release |

## P0 — Viabilidad arquitectónica y espigas (sin producto)

**Objetivos/evidencia a obtener:**

1. **Oracle Ampere A1 ARM64:** crear una VM desechable (autorización del propietario; en esta misión no se contrató) Ubuntu 24.04; Node 24; Docker/Compose; SQLite/`better-sqlite3`; `sharp`, `@napi-rs/canvas`, OCR si aplica; `opencode`, `codex exec`, `vibe -p` en imágenes separadas. Verificar wheel/binary/optional package y licencias. Si no se puede autorizar Oracle, usar VM ARM64 equivalente sólo para la prueba.
2. **Prueba de servidor mínimo:** proceso Node sin Electron que abra una DB de prueba, sirva `/health` y un chat con provider mock; no importar `src/main` completo. Medir RSS/CPU en A1.
3. **Prueba de sandbox:** un worker no privilegiado con rootfs read-only, cgroup CPU/RAM/PIDs/disco, red denegada y provider proxy; confirmar que no ve el Vault/SQLite/otro tenant.
4. **PWA/Safari real:** probar el POC actual/local en iPad Safari/WebKit (y Chrome Android si hay dispositivo): instalación desde Compartir, standalone, safe areas, teclado virtual, suspensión, reconexión, almacenamiento/cache/clear, actualización de SW. El POC sintético actual solo se midió en Chrome headless de escritorio.
5. **Dependencias/permisos:** inventariar qué partes de `src/main` importan Electron/safeStorage/paths y estimar extracción; ADR de `SecretWrapPort`, paths, event bus. Verificar que el servidor no requerirá Chromium.
6. **Decisión de alcance:** confirmar que WEB será cliente principal para conversaciones y que STUDIO conserva modo local/avanzado; aceptar riesgos de Oracle (capacidad/reclamo, sin SLA) y definir backup/export/migración.

**Criterio de salida:** todos los resultados anteriores documentados; si Oracle ARM64 falla en piezas críticas, cambiar hosting inicial a x86-64 Hetzner sin cambiar arquitectura, o resolver el binario antes de P1.

**Rollback:** ninguna producción/VM permanente; destruir recursos de prueba; no usar credenciales reales.

## P1 — Núcleo web compartido

**Objetivo:** una sola fuente de código para el negocio de chat y la UI que ambos clientes puedan consumir.

**Dependencias:** P0 aprobado.

**Trabajo:**

- formalizar paquetes compartidos (UI ya reusable; nuevos `chat-core`, `web-transport`, `contracts`): extraer componentes de chat/composer/mensajes, stores y hooks de negocio sin `window.api`/`ipcApi`.
- definir interfaces inyectables: `ChatTransport`, `AuthSession`, `ModelsSource`, `RunEvents` (SSE/WebSocket), `UploadPort`, `PreferencePort`; implementación Electron (IPC existente) y HTTP (web).
- normalizar contratos de API de alto nivel desde `src/shared`; zonificar operaciones: lecturas, mutaciones idempotentes, runs/eventos; no exponer handlers IPC genéricos.
- componer un shell web de chat mínimo que use `@cherrystudio/ui` real y un adapter HTTP mock; mantener build de STUDIO sin regressions.
- no portar aún el árbol de 2,515 archivos renderer completo ni el plugin VCS; no tocar capacidades existentes de Studio más allá de imports compartidos con tests.

**Archivos/módulos potenciales:** `packages/chat-core/**` (nuevo), `packages/ui/**`, `src/shared/**`, `src/renderer/components/chat/**` (extracción gradual), `src/renderer/ipc/ipcApi.ts` (implementación adapter), `src/preload/**` (sólo adaptador Electron), `src/main/ai/streamManager/**` (extracción a core headless), `electron.vite.config.ts` (alias/entradas, no cambiar el renderer general).

**Aceptación/pruebas:**

- un componente/hook/negocio de chat compilado en STUDIO y PWA desde la misma fuente, con un contrato de transporte sustituible;
- pruebas unitarias de reducer/estados de run/cancelación/reconexión/model selector; pruebas de no-regresión del renderer Electron y screenshots base;
- auditoría de imports del nuevo paquete: sin `electron`, `node:*` ni `window.api` en módulos web.

**Rollback:** paquetes nuevos tras flag/entrada separada; no mover componentes críticos del Studio hasta que el adaptador esté probado. Un fallo deja el Studio como está.

## P2 — CHATSY SERVER y autenticación multiusuario

**Objetivo:** backend independiente en Linux sin Electron, con cuentas COMMAND/hijo, persistencia y stream.

**Dependencias:** P1 (core + transport contracts); P0 ARM64/osp.

**Trabajo:**

- imagen Node 24 headless multiarch; `server-core` extraído (DB/migraciones Drizzle, ProviderRegistry/aiCore, chat-run/stream, paths/secret wrap); SQLite+WAL y volumen por tenant; `SecretWrapPort`/VaultCore; no Electron.
- gateway HTTP `/api/v1`: authn/session/refresh/CSRF, owner/admin/member, cuota por usuario, `/me`, `/models`, `/conversations`, `/runs` y SSE/WS; cancelación/idempotencia/`Last-Event-ID`; sin erl API genérica.
- configuración de providers **server-side**: primer provider externo, p.ej. OpenRouter o un OpenAI-compatible autorizado; no guardar claves en browser/DB en claro; modelo permitido por usuario.
- Docker Compose: `server`, reverse proxy TLS, volumen de datos, scheduler de backups, healthchecks; sin broker nuevo; usar Vault/formato existente adaptado.
- definir backup/restore, export de account, retención y recovery de SQLite; añadir tests de isolación (dos tenants no ven conversaciones/files/Vault).
- despliegue de prueba sólo LAN/VPN (WireGuard/Tailscale) o loopback; no público todavía.

**Archivos/módulos potenciales:** `packages/server-core/**` (nuevo), `packages/remote-protocol` (referencia contractual), `src/main/data/db/**` y `migrations/**` (extracción), `src/main/ai/streamManager/**`, `src/main/features/apiGateway/**` (posible pieza de provider, no como auth de usuarios), `src/main/services/credentials/vaultCore.ts`; `deploy/` nuevo con Dockerfile/Compose/Caddy; nueva doc de operaciones.

**Aceptación/pruebas:**

- `docker compose up` en Linux ARM64/x86_64 levanta server+proxy sin X/Chromium; `/health` y login funcionan;
- padre e hijo tienen DB/volumen/files/Vault independientes; test de acceso cruzado por ID/URL falla;
- chat corto con provider mock a través de SSE; cancelar/reconectar conserva run y no duplica; cierre del navegador no mata el run;
- backup/restore completo probado en VM desechable; sin secretos en imagen, logs ni repositorio;
- imágenes con digest fijado, migraciones al arrancar y rollback a release anterior documentado.

**Rollback:** desplegar en LAN/VPN con una DB de demo, export previa; detener Compose y volver a imagen anterior; el Studio no depende del servidor.

## P3 — PWA de conversaciones (MVP)

**Objetivo:** una tableta real usa CHATSY WEB sin instalar CHATSY STUDIO ni HOME.

**Dependencias:** P2.

**Trabajo:**

- PWA shell chat responsive: login/logout, catálogo de modelos permitidos, historial básico, crear/continuar conversación, streaming/cancelar, reconexión, errores claros.
- manifest/instalación/standalone; service worker versionado; CSP; cookies seguras; CSRF; no cachear mensajes clínicos/API por defecto; mostrar estado offline real por fallo de red, no sólo `navigator.onLine`.
- servidor estático separado (Cloudflare Pages o Caddy) y API en otro origen; configurar CORS/CSP/HSTS/orígenes exactos.
- onboarding mínimo de cuenta; sin proveedores/keys en el cliente. Preparar migración/versión mínima de API.

**Aceptación/pruebas:**

- recorrido real en iPadOS (Safari) y Android Chrome: instalar, login hijo, listar modelos, enviar, ver stream, cancelar, cerrar/reabrir/desbloquear, recuperar historial; sin overflow horizontal/safe-area rota;
- prueba de streaming con servidor y latencia real de red; matar pestaña y verificar que run continúa/reconecta; modo offline muestra shell y no filtra contenido;
- un usuario no administrativo no puede acceder a rutas/IDs del otro; owner puede revocar sesión/cuota y surte efecto;
- Lighthouse/PWA checks (no sustituyen Safari/iPad); no secrets/service worker cache inesperado; presupuesto de carga acordado con datos reales, no un número inventado.

**Rollback:** desactivar la PWA/flag de acceso público; conservar STUDIO; backups/export; los datos del servidor de prueba se pueden borrar. No migrar datos de Studio en el MVP.

## P4 — Historial, proyectos, memoria y TASTE

**Objetivo:** persistencia central útil para el uso principal y paridad selectiva con Studio.

- búsqueda/historial completo, export/import, cuotas/retención de datos, ramas si el core web está listo;
- proyectos/workspaces del servidor; no abrir discos locales desde la PWA; importar/exportar mediante upload controlado;
- memoria/instrucciones por tenant; decidir si un `TASTE` nuevo de servidor tiene sentido.

**TASTE gate:** v0.4.1 no lo contiene (el código está en trabajo NOVA no consolidado); el diseño revisado es para propietario único, con almacén local cifrado y sincronización opcional; no asumir multiusuario. Antes de incluirlo: ADR de ownership, claves/custodia server-side, cifrado por tenant, portabilidad/eliminación, separación de información clínica y pruebas de fuga entre padre/hijo. Si no se aprueba, no se incluye; su ausencia no bloquea P4 datos generales ni P3 MVP.

**Pruebas:** búsqueda aislada por tenant, export no incluye secretos, restore/retención/borrado; TASTE sólo con pruebas multi-tenant propias si se aprueba.

## P5 — Capacidades avanzadas y CHATSY WORK remoto

**Objetivo:** ampliar paridad sin sacrificar Studio ni prometerlo todo en MVP.

- **CHATSY WORK remoto:** workspace del servidor en contenedor por sesión, filesystem limitado, terminal/procesos sólo dentro, agentes CLI permitidos, aprobaciones por usuario, cuotas y egress; perfiles member deshabilitados por defecto.
- **Agentes:** comenzar con Pi Durable adaptado y un piloto con OpenCode; sólo luego Codex/Mistral Vibe según licencias/ToS; Command Code no imagen base; agentes ACP selectivos; `Remote Device` de STUDIO se puede ofrecer como complemento, no como requisito de WEB.
- **MCP/Skills** allowlist, sandbox y UI por usuario; **archivos/documentos/imágenes** con límites y cifrado; **notificaciones Web Push** y **voz/cámara** progresivas y probadas por dispositivo; **artefactos interactivos** en sandbox sin `<webview>` nativo.
- CHATSY HOME se registra como provider privado opcional; su fallo no bloquea chat/modelos externos/agentes server.

**Pruebas:** escape de sandbox/tenant, cuota y cancelación de procesos, revocación de sesión, egress allowlist, un usuario no ve workspace del otro; pruebas de dispositivo real; revisar AGPL/notices por cada runtime.

## P6 — Validación multiplataforma y gate de producto

- Matriz real: iPadOS/iOS Safari, Android Chrome, Windows/Linux/macOS Chromium/Edge; PWA instalada y navegador normal; teclado, orientación, reanudación, almacenamiento, update.
- Seguridad multiusuario/abuse tests, backup/restore, revocación, cuotas, privacidad clínica; revisar que fuentes AGPL correspondan a la release servida.
- Load test modesto para 2 usuarios y escenarios de caída (HOME off, provider timeouts, server restart); documentar RPO/RTO y plan de migración Oracle→pago si crece.
- Aceptación de owner; sólo entonces declarar CHATSY WEB “cliente principal” disponible. Hasta aquí es candidato arquitectónico.

## 3. Gates transversales y rollback

- **No iniciar P2/P3** sin P0 ARM64/extracción y sin aprobación de riesgo Oracle; si falla ARM64, usar x86-64 pagado y mantener contrato.
- **No habilitar Work remoto** para miembros hasta sandbox multiusuario probado; no publicar terminal/filesystem/Vault ni IPC genérico en Internet.
- **No introducir TASTE** en multiusuario sin rediseño y pruebas de fuga; no copiar archivos `.chatsy-data` de Studio a un tenant sin decisión.
- Cada fase mantiene STUDIO local intacto; no migrar automáticamente sus datos. No se congelan actualizaciones de Studio; cambios compartidos requieren tests en ambos clientes.
- Flags de API/feature, backups verificables y releases inmutables son el rollback; nunca depender de borrar/recrear producción sin export.

## 4. Criterios de parada

- Oracle A1 no puede ejecutar Node/SQLite/agentes ARM64 de forma reproducible.
- El servidor headless no se puede extraer sin Chromium/Electron para el MVP.
- Un test demuestra fuga de datos/files/Vault entre tenants.
- El PWA no es usable/estable en iPadOS Safari real (offline shell, streaming, reconexión).
- Licencia/términos de un agente no permiten el uso previsto en servidor.

En cualquiera de esos casos, no se “mitiga” ampliando alcance ni prometiendo paridad: se rediseña o se pospone la fase. **Dictamen:** HYBRID ARCHITECTURE RECOMMENDED; P0–P3 es el único MVP recomendado, con Studio siempre preservado.
