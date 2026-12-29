# CHATSY SERVER — ALOJAMIENTO Y ARQUITECTURA HEADLESS
## Addendum 01/02 de MISSION 031-A

**Auditor:** DIESEL · **modo:** read-only · **fecha:** 2026-12-23
**Decisión estratégica que implementa:** CHATSY WEB es cliente principal potencial; no depende de CHATSY STUDIO activo ni de CHATSY HOME. CHATSY HOME es proveedor opcional.
**Naturaleza:** arquitectura propuesta; no se contrató servidor, no se desplegó nada, no se probó ejecución real en Oracle ni en ARM64.

## 1. Componentes y frontera

```text
                 HTTPS / WSS · origen estático separado
  PWA universal ─────────────────────────────────────────────┐
        │ JWT/cookie de sesión, CSRF, stream cursado           │
        ▼                                                      │
  ┌──────────────── CHATSY SERVER (Linux headless) ─────────┐  │
  │ gateway API v1 · authn/authz · cuotas · auditoría        │  │
  │ tenant runtimes (1 por usuario) · SQLite/archivos/Vault  │  │
  │ agent-sandbox workers (contenedor/sesión, sin host)      │  │
  │ workflow de runs/SSE · backups · migraciones             │  │
  └───────────────┬───────────────────────┬─────────────────┘  │
          provider HTTPS               WireGuard/túnel seguro   │
                  ▼                       ▼                    │
          APIs de modelos              CHATSY HOME              │
          autorizadas por usuario      (opcional)               │
                                                                 │
  STUDIO portable ── modo local completo, sin red obligatoria ──┘
```

- **Cliente web:** shell PWA nuevo y compartido (ver propuesta). No ejecuta Node, proveedores con claves, agentes ni terminal.
- **SERVER:** un servicio control-plane + workers; sin Electron, Chromium, ventana ni escritorio. Es el dueño de cuentas, datos, runs y cuotas.
- **HOME:** sólo inferencia local opcional tras conexión privada autenticada. Su ausencia no rompe ningún flujo; se elige otro provider.
- **STUDIO:** se conserva exactamente como cliente avanzado local/ALWAYS PORTABLE; no es backend de WEB.

## 2. Cómo se consigue headless sin reescribir todo

### 2.1 Lo que no se puede importar sin más

En CHATSY 0.4.1 el proceso **main** no es un servidor Node normal:

- 1,912 archivos productivos; **193 importan Electron** y 519 importan builtins de Node;
- `CredentialVault` importa `app, safeStorage` de Electron (`src/main/services/credentials/credentialVault.ts:4`); `DbService` abre `better-sqlite3` usando `application.getPath`; logging, lifecycle y paths asumen aplicación Electron;
- providers/streaming/agentes dependen de servicios y event buses del main; `ApiGatewayService` es un gateway de modelos dentro de Electron, no un API de cuentas/historial.

**No se recomienda** usar `xvfb-run electron` como “servidor” para el producto: esto incumple el addendum y arrastra Chromium/Electron/ventanas/ciclo de vida de escritorio.

### 2.2 Extracción recomendada de `server-core`

1. Extraer como paquete headless los dominios sin UI: DB/migraciones Drizzle, ProviderRegistry, `aiCore`, adaptadores de chat y stream, AgentSession/Pi Durable, MCP, Skills y vault core. Empezar por un vertical mínimo **auth+users→modelos→conversación/run→stream→persistencia**.
2. Sustituir dependencias de plataforma por interfaces:
   `AppPaths`/`application.getPath` → paths de tenant;
   `CredentialVault` manager → `SecretWrapPort` del host + mismo `vaultCore`;
   `BrowserWindow/ipcMain` → controllers HTTP/SSE/WebSocket tipados;
   preload/`window.api` → DTOs/contratos de `src/shared` y cliente web.
3. Fase MVP: **un perfil runtime por tenant** con su propia DB SQLite Drizzle, volumen, Vault, cuotas y worker. No hace falta añadir `user_id` a cientos de tablas existentes de un solo dueño: el límite de seguridad es el proceso/contenedor/DB/volumen; el gateway autentica y resuelve tenant. El padre administra una cuenta hija separada.
4. `AgentSessionRuntimeService` y runtimes ACP/Codex se extraen como librería o servicio por tenant; cualquier storage/cwd/config de agente apunta al volumen del tenant, nunca a un `$HOME` compartido. Para tareas de código, un **contenedor worker por sesión** con workspace propio, sin Docker socket ni host paths.
5. **No** portar todavía features dependientes de Electron: updater, ventanas, computer-use, webviews, mini-apps, automatizaciones de escritorio, global shortcuts, `node-pty` del host. Se quedan en Studio o se rediseñan después.

### 2.3 Reutilización concreta

| Capa | Paquete/código fuente | Cómo se usa en SERVER |
|---|---|---|
| UI | `packages/ui` (1,891 archivos prod., 0 Electron/Node) | Web shell; también se compila en Node SSR si hiciera falta, no es dependencia de API |
| Modelo/proveedores | `packages/aiCore`, `packages/provider-registry` | Importar desde server-core; red saliente desde servidor; claves nunca al browser |
| Protocolos | `shared`, `gen-ui-protocol`, `file-preview`, `remote-protocol` | Contratos; `remote-protocol` es adicional para Phone Remote, no API principal |
| Persistencia | Drizzle + migraciones actuales, SQLite por tenant | requiere adaptar path/lifecycle; no reescribir tablas para 2 usuarios en MVP |
| Vault/cifrado | `vaultCore`, manager adaptado | único vault lógico por tenant; custodia de clave en servidor (secreto de host/KMS), no Electron `safeStorage` |
| Agentes | `agent-runtime-pi-durable`, adapter `opencode-acp`, `codex`, `vibe-acp`, `acpPresets` | Sólo en workers aislados; almacenes/HOME por tenant/sesión; autenticación por usuario |
| Stream | lógica `AiStreamManager`/`AiService` | ejecutar en servidor y proyectar eventos por SSE/WebSocket; persistir el run y permitir reconexión |
| Web Push/jobs | new scheduler/notification service | centralizado; no depende de pestaña abierta |

**Esfuerzo:** extraer core headless es un proyecto de ingeniería real, no un pequeño wrapper. Los PRs upstream web-core (closed) confirman que `src/main` en browser obliga a gran cantidad de shims aunque no tuviera Electron. Por eso SERVER debe empezar acotado (chat) y ser dueño de su API; no intentar emular todos los IPC del Studio.

## 3. Alojamiento: opciones y costos reales

Los precios son los publicados oficialmente al 2026-12-23; no incluyen IVA si el proveedor lo indica así, ni dominio, ni APIs de modelos. Deben verificarse antes de contratar.

### 3.1 Opciones evaluadas

| Opción | CPU/RAM/disco | Precio base verificado | Ventajas | Límites/riesgo |
|---|---|---|---|---|
| **Oracle Cloud Always Free — VM.Standard.A1.Flex (ARM64)** | **2 OCPU + 12 GB RAM** por tenancy; 200 GB block total; 10 TB/mes salida | **$0** dentro de límites | Candidato inicial 0-coste; ARM64 real; Ubuntu soportado; 10 TB es amplio para chat; separación de HOME | Capacity “out of host capacity”; instancias idle pueden reclamarse (95p CPU<20%, red<20%, RAM<20% A1 en 7 días); home region; sin SLA de producción gratuito; no para LLM local. Ver §3.2 |
| **Hetzner Cloud CPX22 (x86-64)** | 2 AMD vCPU, 4 GB RAM, 80 GB NVMe | **€16.99/mes** ex-VAT + IPv4 €0.50 + backups 20% ≈ **€20.89/mes** | Precio/prestaciones predecible; x86-64; más opciones de admins; backups | RAM escasa para dos workers + builds; un solo nodo; coste mensual; revisar backup/IVA |
| **Hetzner Cloud CPX32 (x86-64)** | 4 vCPU, 8 GB RAM, 160 GB NVMe | **€30.49/mes** ex-VAT + IPv4 €0.50 + backups 20% ≈ **€37.09/mes** | Margen para 1–2 agentes ligeros + DB; más disco | Aún sin GPU; coste; no ejecutar modelos locales aquí |
| **Hetzner CAX11/CAX21 (ARM64)** | CAX11 2 Ampere/4GB/40GB €6.49; CAX21 4/8/80 €10.99 (lista) | Lista €6.49/€10.99 ex-VAT (+IPv4/backups) | ARM64 económica si está disponible | La página de cost-optimized mostraba **“not available”** al consultar; no asumir disponibilidad |
| **Contabo Cloud VPS 4 / Plus 4** | Cloud VPS 4: 4 vCPU/8 GB/100 GB SSD; Plus4: 4/8/150 GB NVMe | La página oficial mostraba **desde €5.76/mes** (VPS4) y **€10.80/mes** (Plus4) en la promoción observada; verificar plazo/IVA/moneda | Más RAM barata para workers | Promociones por plazo, sobreventa/rendimiento variable, soporte variable; no escogido como primario |
| **Cloudflare Pages (estático)** | CDN global; requests estáticos ilimitados y gratis en Free | **$0**; Functions/Workers tienen 100k req/día compartido free | Separa estático del backend; HTTPS/DDoS; reduce carga del VPS | Dependencia TLS/CDN; no guardar datos/secretos; API del backend debe ser otro origen; términos del proveedor y disponibilidad de cuentas; no obliga a Cloudflare Workers |
| **Nginx/Caddy estático en el VPS** | Reutiliza CPU/red del VPS | Incremental **$0** | Sin terceros; mismo dominio/HTTPS | Consume tráfico/CPU del VPS, no CDN; un solo punto de fallo; más mantención TLS |
| **GitHub Pages / Netlify / Vercel gratis** | Estático | Alternativas según plan vigente | Simplicidad | Las condiciones/cuotas cambian; planes gratuitos limitados o públicos; no auditar cada uno aquí. La PWA es estática y no queda atada si se entrega `dist/` estándar |

**Cálculo mínimo con Oracle Always Free:** VPS **$0**, estático Cloudflare Pages **$0**, TLS Let’s Encrypt **$0**, dominio opcional (~US$10–20/año, cotización real no verificada), APIs de terceros **excluidas**. Backup externo opcional puede usar los 20 GB Always Free de Object Storage dentro del mismo tenancy (no es backup fuera de proveedor) o un almacenamiento local/otro que se decida. El riesgo de reclamación/capacidad obliga a export/backup y plan de migración, **no** a tratar Oracle como único destino dependiente.

### 3.2 Oracle Always Free A1: idoneidad inicial y verificación

La documentación oficial de Oracle al 2026-12-23 dice:

- Ampere A1: primeras **1,500 OCPU-horas y 9,000 GB-horas/mes** gratis; equivale a **2 OCPU y 12 GB** por tenancy (antes se citaba 4 OCPU/24 GB: **no usar esa cifra vieja**).
- **200 GB** de block storage total y cinco backups de volumen; **10 TB/mes** de salida gratis.
- Puede haber **“out of host capacity”**; intentar otro availability domain o esperar. Las cuentas idle pueden reclamarse (A1: CPU 95p<20%, red<20%, RAM<20% durante 7 días). Es “Always Free”, no SLA empresarial.
- Ubuntu/Oracle Linux soportados en A1; para ejecutar Node 24, Docker/Compose, Caddy/Nginx, SQLite, agentes CLI para ARM64 hay que construir imágenes **linux/arm64** y validar en la instancia real.

**Conclusión:** Oracle Always Free A1 es un **candidato inicial razonable para un piloto familiar de 2 usuarios**, siempre que: (a) sólo control-plane+DB+ligeros workers; (b) no se pretenda inferencia local LLM en 2 OCPU/12GB; (c) haya backup/export y plan de migración a Hetzner/otro VPS; (d) se acepten costo-cero sin SLA y el risk register. No se recomienda como única infraestructura de un servicio crítico o datos clínicos sin backup/restauración y responsabilidad explícita.

### 3.3 Capacidad y prestaciones mínimas

**Mínimo del piloto (INFERIDO, no medido):** 2 OCPU ARM64, 12 GB RAM, 100 GB de datos, salida <10 TB/mes. Control-plane Node+SQLite(+WAL)+Caddy: ~0.3–1 GB de RAM según bibliotecas; 2 usuarios: 1–3 GB restantes para un worker de agente ligero. En Oracle A1 hay que limitar **una tarea agéntica de código activa** o dos extremadamente ligeras; los builds/tests pueden consumir CPU/RAM por ráfagas. Para dos sesiones simultáneas con builds o para `CHATSY WORK` cómodo, Ryzen/ARM 4 vCPU/8GB (Hetzner CPX32/CAX21 si disponible) es más realista.

**No ejecutar aquí:** modelos GGUF de 7B+ (2 OCPU ARM/12GB no es un servidor de inferencia útil; 16GB GPU de HOME es otra máquina), muchas sesiones concurrentes, crawlers, compilaciones grandes por defecto. Esos casos se enrutan a modelos externos o a HOME; se ponen cuotas de CPU/RAM/PIDs/disco y timeout/max turns.

**Requisitos recomendados:** Ubuntu 24.04 LTS ARM64 (Oracle) o Debian/Ubuntu x86-64 (Hetzner), Docker Engine/Compose o Podman rootless, Node 24 en imagen fijada, reverse proxy Caddy/Nginx+Let's Encrypt, disco 100GB+, backup diario cifrado fuera del filesystem primario, USB temporal para restore, monitorización básica (uptime, disco, CPU, RAM, errores).

## 4. Despliegue estático separado del backend

**Recomendación:** `web-dist/` estático (Cloudflare Pages u otro CDN) y `api.chatsy.example` del VPS; PWA usa `https://app…` con `connect-src`/CORS restringidos al API. Alternativa inicial sin tercero: Caddy en el mismo VPS sirve ambos con rutas/orígenes separados; no mezclar cookies con el contenido estático.

- Cloudflare Pages: `npm/pnpm build` genera artefactos estáticos versionados; publicar por API/CLI sin darle acceso al VPS ni claves. HTTPS/DDoS los aporta el proveedor. CDN Static free requests unlimited (según docs al 2026-12-23); Functions no son necesarias.
- Cambiar de CDN/hosting no debe requerir código: no usar APIs propietarias de Cloudflare; manifest, service worker, rutas relativas a `APP_ORIGIN` y configuración de API. Evitar lock-in; un self-hosted Caddy estático es fallback.
- **No** usar Workers KV/D1/R2 del proveedor para la fuente de verdad de la app en MVP: la persistencia central debe pertenecer a CHATSY SERVER (SQLite/volumen por tenant) y ser portable; reduce dependencias y separa correctamente datos clínicos.
- Política de cache: hashed assets `immutable`; `index.html`/`sw.js`/manifest `no-cache`; API `no-store`. Service worker no cachea respuestas de API clínicas por defecto.
- Despliegue del servidor: imágenes versionadas `ghcr` u otro registry controlado; Compose con healthcheck, `restart: unless-stopped`, volumes fuera de la imagen; nunca `latest` flotante para producción. Migraciones antes de servir, backup previo, release ID y rollback a imagen anterior.

## 5. Autenticación, cuentas y permisos

- **Bootstrap del owner:** crear contraseña fuerte/llave de recuperación, no una cuenta demo; SSO/OAuth opcional pero no obligatorio; primeros accesos sólo en LAN/VPN si se desea.
- **Cuentas:** `owner` (COMMAND) y `member` (hijo) con `tenant_id` distinto. Password hashing Argon2id; WebAuthn/passkeys o TOTP opcional; sesiones server-side con cookie `HttpOnly/Secure/SameSite=Lax/Strict` y CSRF token. Nunca JWT sin revocación o credenciales en localStorage.
- **Dispositivos:** sesiones revocables, rotación de tokens, lista de dispositivos (modelo/último acceso), logout global. Trusted Device de CHATSY STUDIO no es el sistema de cuentas de WEB; si se reutiliza su protocolo será como canal de emparejamiento separado, no como autenticación de usuarios.
- **Permisos del hijo:** cuotas CPU/RAM/disco/tokens/cost, modelos/providers permitidos, tools/MCP/Skills, Work **apagado por defecto**, filesystem sólo su tenant, retención de conversaciones y “no exportar/borrar todo” si el padre no lo permite. La UI no es el control: el API y el worker deben denegar.
- **Administración:** acciones del owner auditadas; no leer contenido del hijo sin una capacidad explícita (p. ej. cuota/resumen) y, si se requiere supervisión parental, informarla claramente e implementar consentimiento/política familiar. Para datos clínicos, principio de mínimo privilegio y separación.

## 6. Aislamiento de ejecución de agentes

- **Nunca** ejecutar agentes CLI con el usuario Linux del control-plane ni montar su HOME/Vault. Cada sesión de código/Work usa un contenedor rootless, sin privilege escalation, seccomp/AppArmor, filesystem de trabajo del tenant y límites cgroup. (`bwrap`/`sandbox-exec`/mxc de CHATSY STUDIO no equivalen a aislamiento multi-tenant de servidor.)
- Imagen por sesión con `--cap-drop ALL`, `--read-only` rootfs temporal, tmpfs acotado, `--pids-limit`, cuota de CPU/memoria/disco, `--security-opt no-new-privileges`; sin Docker/Podman socket dentro; sin `/var/run` de host; sin red salvo proxy/allowlist de providers; egress logs/rate limits.
- HOME/config/cache por tenant o efímero por sesión; los login OAuth de CLI no se comparten entre padre/hijo; nunca inyectar tokens de otra cuenta. Para credenciales de provider, evaluar broker de egreso que inyecte en cabeceras sin dejarlas en archivos; mientras tanto secretos efímeros y no logs. No duplicar Vault de formato: su custodia de clave se adapta.
- Tool approvals: la PWA puede recibir solicitudes y responderlas, pero el worker impone allowlist y timeout; una aprobación del usuario no autoriza salir del sandbox. Work/terminal se deshabilitan en hijo por defecto; si se concede, sólo dentro de su contenedor/proyecto.
- Revocar una sesión: invalidar token de sesión + SSE/WS, matar worker y subprocesos (cgroups), borrar secretos efímeros, mantener audit log; `docker kill` no es suficiente sin control de procesos.
- MCP/Skills: instalar sólo fuentes allowlist/firmadas; límites de memoria/red; no ejecutar en browser; consentimiento por usuario; paquetes de terceros tienen su propio riesgo/licencia.

## 7. Agentes headless: compatibilidad individual

**Nivel de evidencia:** “documentación oficial/enpackage” no es ejecución en Oracle ARM64; esta columna se marca NO VERIFICADO en ARM64 hasta hacer la prueba.

| Agente | Headless documentado | Licencia / código | Auth y multiusuario | ARM64 Linux | Veredicto CHATSY SERVER |
|---|---|---|---|---|---|
| **OpenCode** | Sí: `opencode run`; servidor local de fondo; `--standalone` para servidor privado (docs oficiales) | npm `opencode-ai` **MIT**; repo official `anomalyco/opencode` (mitad de 2026) | Auth propia por CLI/proveedor; sesiones/config en HOME; no compartir ese HOME entre usuarios. Usar `--standalone` y `HOME`/XDG por tenant | `opencode-linux-arm64` y variante musl publicados como optionalDependency (npm audit metadata 1.19.6) | **Candidato piloto**; ejecutar en worker; verificar versión/paquete oficial |
| **Codex** | Sí: `codex exec` (docs OpenAI); el adapter CHATSY usa `codex app-server` | `@openai/codex` **Apache-2.0** (npm), licencia de app codex incluida en paquetes CHATSY | Login ChatGPT o API key; login de suscripción es individual y los términos de uso multiusuario no están autorizados por esta auditoría. Usar API key/BYOK por tenant; no compartir auth.json | `@openai/codex-linux-arm64` optional package publicado (`0.180.0` consultado) | **Candidato con condiciones**; revisar ToS de la cuenta/plan antes de habilitar |
| **Mistral Vibe** | Sí: `vibe --prompt/-p ... --output json` o `streaming`, sesiones/resume, límites de tokens/precio/tiempo (docs oficiales) | PyPI `mistral-vibe` **3.2.9**, `license_expression: Apache-2.0`; rueda manylinux aarch64 publicada | Setup/login o API key Mistral; APIs de pago/uso según cuenta; no compartir credenciales; opt-in del usuario | `manylinux_2_28_aarch64` 88.4 MB wheel publicada; requiere Python ≥3.12 (usar imagen UV aislada) | **Candidato piloto**; un contenedor por ejecución; no autoapprove sin política |
| **Command Code (`cmd`)** | Sí: `cmd -p/--print`, `--output-format json` NDJSON, sesiones, `COMMAND_CODE_API_KEY`; docs headless oficiales | npm `command-code` **UNLICENSED**; sin repositorio público; no redistribuir ni asumir términos de servicio | `cmd login` o `COMMAND_CODE_API_KEY`; planes/suscripción; no está claro permiso de uso compartido en servidor | **NO VERIFICADO** (paquete no declara optional platform package; no ejecutado en ARM64) | **No incluir en imagen base/MVP**. Sólo opt-in si COMMAND revisa licencia/ToS y autoriza; no usar clave propia para varios usuarios |
| **Pi Durable (CHATSY)** | Runtime TypeScript propio; `createPiDurableRuntime`; el driver desktop suministra storage/gateway/host; puede adaptarse a host headless | Paquete interno CHATSY (AGPL del repo), 57 archivos, sin import Electron | Requiere extraer driver/servicios, gateway y por-tenant storage; no auth web propia | **NO VERIFICADO en ARM64 real**; TS/Node 24 es portable en principio; dependencias nativas del host requieren prueba | **Pieza objetivo del SERVER**; primer agente interno a extraer; no es “gratis” ni inmediato |
| **Otros ACP** | El protocolo ACP es stdio JSON-RPC; existen paquetes para ~30 (Goose, Cline, Copilot, Hermes, Kilo, Kiro, Junie, DeepAgents…); no todos tienen modo no interactivo/multiusuario | Varía: muchos CLIs propios, licencias y ToS distintos; adapters CHATSY no cambian la licencia del agente | Auth propia, a menudo HOME/archivos personales; hay que validar soporte headless y permission modes por agente; no generalizar | Varía; no hay prueba ARM64 de cada uno | **Sólo allowlist probada**; empezar por los tres/familia de arriba; no ofrecer catálogo ACP completo en WEB |
| **MCP** | Protocolo cliente/servidor; usable headless en Node | Varía por servidor (MIT/Apache/comercial); código de terceros no confiable | Config por tenant, tools allowlist; no acceso al host; auth por tool | Depende del servidor; preferir servidores Node/Python puros con imagen multiarch | **Sí en servidor**, sandbox y consentimiento; no en PWA |
| **Skills** | Artifacts/files que agentes consumen; CHATSY tiene skills y SDK; no requieren renderer | Mezcla de código propio/plugins/terceros; revisar licencia | Sólo las seleccionadas por usuario; filesystem propio; no instalar global | Depende del contenido; no asumir ARM64 para binarios incluidos | **Parcial**: portar catálogo habilitado, no todas las skills |

No se verificó autenticación real ni se instalaron estos agentes. En particular **no** debe asumirse que una suscripción individual (ChatGPT/Claude/Command Code/OpenCode console) puede compartirse entre padre e hijo o usarse como backend de un servicio multiusuario; el diseño usa credenciales por cuenta/API o proveedores self-hosted cuando los términos lo permitan.

## 8. Almacenamiento central, backups y cuotas

- **MVP:** un SQLite+Drizzle (WAL) y volumen de archivos **por tenant**, dentro del servidor; no sólo una DB compartida sin scoping. SQLite es suficiente para dos cuentas; si se escala a muchos usuarios se evalúa Postgres, pero no en MVP. Evitar `better-sqlite3` en browser; el servidor Linux usa binario ARM64 o build nativo validado.
- Archivos: cuota por cuenta, separados del root del API; antivirus/parseo, límites, retención; no symlinks/host paths. Adjuntos nunca en `dist/` estático.
- Vault: mismo `vaultCore`, adaptador de custodia de clave de host (`SecretWrapPort` / KMS/HSM); no reimplementar cripto. La clave maestra nunca se guarda en Git/logs ni se envía a la PWA. Backup del vault y DB por separado, cifrado, con prueba de restauración.
- Backups: diarios automáticos + copia externa cifrada (por ejemplo S3-compatible, almacenamiento propio o el backup de Hetzner); una copia local en el mismo VPS no es suficiente. `restore` documentado y probado. Oracle: usar el block backup free y export fuera del proveedor; aceptar que no hay SLA.
- Cuotas: CPU/RAM/PIDs/disco por worker; requests/min, tokens/costo por usuario/día/mes, tamaño/número de adjuntos, retención, sesiones concurrentes. Alertas al owner antes de agotar.

## 9. CHATSY HOME opcional e independiente

- El SERVER expone un catálogo de providers; HOME se registra como uno de ellos (base URL privada autenticada) con token/credencial por tenant, circuit breaker y health check.
- La ruta se ofrece sólo por red privada (WireGuard/Tailscale/VPN) o túnel de salida; no se publica el puerto de HOME en Internet.
- Si HOME no responde: estado explícito y opción de seleccionar otro provider; **no** hay reenvío automático de historial clínico a terceros. La Web sigue sirviendo chat/modelos externos configurados y Work remoto en workers.
- El formato actual CHATSY HOME de 0.4.1 es sólo un preset OpenAI-compatible (`chatsyHome.ts`), no un daemon headless; para ofrecerlo como servicio real hay que definir/implementar el daemon fuera de esta auditoría. No acoplar su ciclo de vida al SERVER.

## 10. Limitaciones y riesgos abiertos

1. **No existe CHATSY SERVER hoy.** Extraer main de Electron es trabajo mayor y no se ha ejecutado. Un prototipo PWA sintético no valida la extracción.
2. **ARM64 no ejecutado.** Los paquetes Codex/OpenCode/Vibe declaran artefactos linux-arm64; Node y parte de las dependencias tienen optional packages ARM64; faltan pruebas reales de compilación, SQLite nativo, Python/uv, agentes y Docker en Oracle A1. Mark **NO VERIFICADO**.
3. **Oracle capacidad/reclamo** y ausencia de SLA; el owner debe aceptar y tener backup/restore/migración. La cuota Always Free actual es 2 OCPU/12GB, no 4/24.
4. **Seguridad multiusuario** es nueva y el mayor riesgo: una fuga entre padre e hijo, un worker sin sandbox o un API que expone IPC/filesystem/Vault sería crítico. No hay que desplegar Internet hasta tener aislamiento probado; empezar LAN/VPN/Tailscale y luego exponer TLS.
5. **Licencia AGPL:** servir requiere fuente correspondiente; `command-code` es UNLICENSED; términos de suscripciones de agentes no revisados. Ver matriz upstream.
6. **TASTE** no está en 0.4.1 y su modelo actual (propietario único, cifrado local) no es multiusuario; no incluirlo en MVP.
7. **Navegador:** iOS Safari y Android tienen límites de background/notificaciones/almacenamiento; no hay medición en iPad real. La PWA no puede reemplazar el modo offline/local de Studio.
8. **Dependencias externas cambian precios/términos** (Oracle, Hetzner, APIs): este informe fija fecha y fuentes.

## 11. Roadmap de servidor (subconjunto de CHATSY_PWA_IMPLEMENTATION_ROADMAP)

- **P0 (feasibility):** validar Docker+Node+SQLite en Oracle A1 ARM64; `pnpm install` headless multiarch; empaquetar un `server-core` mínimo con auth+users+chat contra un provider *mock*; probar restore/backup; aprobar riesgo Oracle. No OpenAI keys reales.
- **P1 (core):** extraer DB/migraciones y chat/stream, ProviderRegistry/aiCore, paths/secret wrap; tests de tenant y concurrencia.
- **P2 (backend/auth):** servidor desplegado en LAN/VPN, Web Auth, cuotas base, workers y secretos; sin Work todavía.
- **P3 (PWA conversation):** PWA instalable y chat de punta a punta contra un provider permitido; streaming/reconnect/cancel; pruebas Safari/iPad real.
- **P4 (datos):** historial central, búsqueda, proyectos; TASTE sólo tras rediseño.
- **P5 (avanzado):** agentes remotos allowlist, Work/remote, MCP/skills, archivos/imágenes.
- **P6:** penetración/abuso multi-tenant, backup/restore, ARM64/x86_64, uptime y aceptación.

## 12. Dictamen del addendum

CHATSY SERVER headless e independiente es **técnicamente viable y necesario** para una CHATSY WEB principal. El camino correcto es un núcleo compartido extraído de CHATSY, un servidor Node 24 multi-tenant con SQLite/volúmenes por usuario y Docker ARM64/x86_64, PWA estática servida aparte y HOME opcional. Oracle Always Free Ampere A1 es un **piloto inicial de $0 razonable**, no un destino final sin riesgos. El dictamen global sigue siendo **HYBRID ARCHITECTURE RECOMMENDED**, condicionado a pruebas reales ARM64, aislamiento y extracción headless. No se inició implementación ni despliegue.
