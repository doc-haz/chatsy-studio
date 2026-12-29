# MISSION 031-A — DIESEL
# CHATSY MOBILE / CHATSY WEB — AUDITORÍA ARQUITECTÓNICA PWA

**Supervisor estratégico:** CHATSY · **COMMAND:** DOC-HAZ
**Fecha:** 2026-12-23 (America/Mexico_City) · **modalidad:** investigación, auditoría y propuesta; READ-ONLY
**Incluye:** addendum 01 (WEB no depende de HOME/Studio) y addendum 02 (evaluación web-first, CHATSY SERVER headless, Oracle Always Free Ampere A1, ARM64, WORK remoto).

## 0. Dictamen final

### **HYBRID ARCHITECTURE RECOMMENDED**

Se recomienda una arquitectura **web-first con núcleo compartido**, compuesta por:

1. **CHATSY WEB/PWA propio** (shell web/móvil) sobre componentes y contratos compartidos con CHATSY STUDIO;
2. **CHATSY SERVER headless independiente**, Node 24 Linux, sin Electron/Chromium, multiusuario y con persistencia central;
3. **CHATSY STUDIO** conservado como cliente avanzado local e ALWAYS PORTABLE; su modo local no depende de la web;
4. **CHATSY HOME** como proveedor de inferencia local **opcional**, nunca requisito;
5. protocolo Phone Remote/Remote Device upstream sólo como complemento de Work/escritorio, no como backend principal.

**No se recomienda** compilar tal cual el renderer Electron, crear una PWA ligera aislada como estrategia única, ni hacer de Locode una app/motor de CHATSY (decisión 030-A; ver nota final). **Sí es técnicamente posible** una PWA instalable y un backend web-first; **no está implementado ni validado en iPadOS/Android ni ARM64** y no debe anunciarse como disponible. El MVP es P0–P3: autenticación multiusuario, chat con catálogo de modelos, streaming/cancelación/reconexión e historial central, en tableta real y con provider externo; HOME/Work/TASTE no son requisitos del MVP.

## 1. Línea base y limitaciones de la evidencia

- **CHATSY STUDIO v0.4.1 auditado:** snapshot inmutable `cs-v041-src` del commit `105c48fb375bc8e83649fc434a808e19eb38d499` (`package.json` 0.4.1). Su base upstream es `upstream-v2.2.10` (`0621bfa4faa18e20ebb053825ed73731bf60d126`).
- **NOVA seguía trabajando:** `C:\Azuara\Chatsy Studio-v040` estaba sucio y en 0.4.2 (incluye TASTE y OpenDesign sin commit). Por eso el análisis cuantitativo parte de `cs-v041-src`, no del worktree vivo. No se realizaron escrituras en los repositorios de producto.
- **Upstream actual:** [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio) `main` `bebd19a2693df9b3e100c4dae7185dc0b8f00956`, versión `2.2.11`, consultado 2026-12-23. App oficial móvil [CherryHQ/cherry-studio-app](https://github.com/CherryHQ/cherry-studio-app) `main` `0d688c4ad9dc0d45011d8f987ec9527e31046de6`, `0.7.2`.
- **Evidencia experimental:** POC aislado `poc-pwa/` con Chrome 159 headless; NO se probó Safari/WebKit real, iPad/Android real, Docker ARM64 ni Oracle. Las etiquetas VERIFICADO / INFERIDO / NO VERIFICADO / NO IMPLEMENTADO se usan en los documentos y resumen en §7.
- **Directorio:** `C:\Azuara\CHATSY_AUDITS\MISSION_031A`; sin commits/push, sin instalaciones globales, sin credenciales reales, sin despliegue público, sin interferir con CHATSY HOME.

## 2. Hallazgos upstream (resumen)

El detalle está en [CHATSY_PWA_UPSTREAM_REUSE_MATRIX.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_PWA_UPSTREAM_REUSE_MATRIX.md>).

1. **No hay PWA upstream oficial en `main`.** No hay service worker de producto, manifest PWA ni `packages/web-core`. Los paquetes reutilizables existen, pero el shell web no.
2. **Hubo un intento grande y quedó cerrado sin merge.** #22041/#22050/#22053/#22062 (datos SQLite-WASM, chat en browser, bridge de preload, app renderer reuse) fueron reemplazados por #22426–#22428 y cerrados el 2026-11-24. El mantenedor indicó el 2026-10-28 que la Web edition se llevaba primero al repositorio empresarial y que el código comunitario no se cambiaría por ahora. **No es una implementación entregable que CHATSY pueda simplemente actualizar.**
3. **#17315** es una extensión WebUI propia dentro de Electron, open/unmerged; sus propios no-goals excluyen multiusuario, backend independiente y exponer Internet. El mantenedor declinó el rumbo en julio 2026.
4. **La app móvil oficial es nativa Expo/React Native, AGPL-3.0**, no el renderer desktop. Aunque tiene `react-native-web` y `web.output:static` en configuración, no contiene manifest/service worker/scripts web de PWA; no se puede asumir un “build web” de producto. Hay intentos comunitarios sin licencia clara y extremadamente limitados (uno es un overlay de la app móvil; otro tiene ~3 KB), no verificables como base.
5. **Phone Remote/Device Connections sí existe y es valioso**, pero es control de sesiones de agente de un escritorio encendido. Documentación oficial: tres vías (Cherry Relay oficial con Cherry Flash, LAN/VPN, self-hosted Relay gratis). **LAN/VPN y self-hosted no exigen Cherry Cloud**; sin embargo exige CHATSY Studio activo, el protocolo modela `agent`/`configuration` (no chat completo ni multi-tenant) y no es PWA independiente. Verificado en docs/código; no se ejecutó relay/red real.
6. **Licencia:** CHATSY Studio 0.4.1 declara **AGPL-3.0-or-later**; Cherry y la app móvil son AGPL-3.0. Servir una versión modificada por red obliga a ofrecer la fuente correspondiente; los paquetes internos MIT no eliminan esa obligación del conjunto. Hay que revisar además ToS de cada provider/CLI (Command Code es `UNLICENSED`).

## 3. Dependencias y reutilización real

Detalle en [CHATSY_PWA_DEPENDENCY_ANALYSIS.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_PWA_DEPENDENCY_ANALYSIS.md>).

| Medición (v0.4.1, productiva) | Resultado verificado |
|---|---:|
| Renderer: archivos / líneas | 2,515 / 417,053 |
| Renderer: imports directos de Electron / Node | 20 archivos / **0** |
| Renderer: archivos que usan `window.api` | 49 (132 apariciones) |
| Renderer: archivos con `ipcApi` (request/on) | 335 (845 llamadas) |
| Rutas IPC literales distintas en renderer | **481** (cota inferior de llamadas estáticas) |
| `src/shared` archivos/líneas; imports Electron o Node | 431 / 58,046; **0** |
| `src/main`: archivos que importan Electron / builtins Node | 193 / 519, de 1,912 archivos |
| `@cherrystudio/ui`: archivos/líneas; Electron / Node | 1,891 / 61,981; **0 / 0** |

**Interpretación:** el renderer no falla por Node; su acoplamiento real es preload/IPC. Paquetes UI/IA/registry/contratos tienen alta reuse directa. El main (SQLite, Vault, providers, agentes) es **servidor**, no navegador, y debe extraerse a Node sin Electron. Un “compilar el renderer” requiere adaptar cientos de llamadas y decide qué features quedan fuera; los PRs upstream lo demuestran. **No se usan porcentajes de cobertura especulativos.**

## 4. Tamaño real y POC

Detalle en [CHATSY_PWA_SIZE_ANALYSIS.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_PWA_SIZE_ANALYSIS.md>).

- ZIP 0.4.1: **449,461,204 B (428.64 MiB)**; SHA-256 `960e0e766ff7ae238b784f32f8b701652819fc81449fc8a84f9e6f845b8fd58d`. Extraído: **1,117,326,475 B (≈1.04 GiB)** en 1,404 archivos.
- Raíz Electron/Chromium: **309.18 MiB** (22 archivos); exe `CHATSY STUDIO.exe` 239.45 MiB — no separable en Chromium/V8/Node con este ZIP. `app.asar` 222.59 MiB (renderer 88.09 MiB, main 31.09 MiB, node_modules 97.55 MiB empaquetados) y `app.asar.unpacked` **517.99 MiB** de binarios (mise 129.13, bun 109.94, git 92.46, uv 30.33 MiB, etc.).
- **La PWA no lleva Electron, toolchains, SQLite nativo, Vault ni agentes.** El build desktop actual de main window referencia 535 chunks JS y 6 CSS, ≈**9.23 MB sin comprimir / 4.14 MB gzip**; es un baseline no una meta. Una entrada web propia debe ser pequeña y lazy.
- **POC aislado:** React+Vite+PWA, `Button` real de `@cherrystudio/ui` del snapshot, manifest (`standalone`), service worker con precache, selector de 2 modelos sintéticos, streaming `ReadableStream`, cancelación y UI responsive. Build **exit 0 sin Electron** (1,666 módulos); bundle JS 258,625 B / **80,914 B gzip**, CSS 151,101 B / 24,370 gzip, dist total 993,853 B / 685,164 gzip; cache shell 993,698 B (mayormente dos iconos).
- **Chrome 159 headless, dos viewports (820×1180 y 390×844):** manifest HTTP 200, SW activo, sin overflow, streaming parcial y detener OK, sin errores; tras `setOffline(true)`+reload el shell se sirvió desde caché y se controló offline. Tiempos loopback 91.7/67.2 ms; JS heap ~5.1 MB; RSS grupo Chrome ≈342 MiB (no es RAM de iPad). `navigator.onLine` siguió true con red bloqueada -> no usar como única señal. **NO VERIFICADO en Safari/iPadOS, Android real, HTTPS público ni instalación OS.**

## 5. Alternativas evaluadas

Detalle conceptual en [CHATSY_PWA_ARCHITECTURE_PROPOSAL.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_PWA_ARCHITECTURE_PROPOSAL.md>).

| Alternativa | Reuse real | Complejidad / tiempo relativo | Portabilidad / coste | Riesgo y mantenimiento | Veredicto |
|---|---|---|---|---|---|
| A. Compilar renderer existente | Alto nominalmente, bajo en práctica: 335 archivos IPC y 481 rutas; PRs upstream closed | Alta: shims IPC, datos, auth; upstream ~4k líneas sin terminar | Depende de browser/DB WASM; no servidor multiusuario | Alto: fork de renderer, features rotas, updates | No como producto |
| B. Núcleo compartido | Alto real: UI/aiCore/registry/shared sin Electron | Medio: extraer capas; no resuelve por sí solo hosting | Muy portable | Bajo si interfaces limpias; cuidado con regresiones Studio | Base necesaria |
| C. Cliente web ligero aislado | Bajo/medio: UI seleccionada, no chat-core | Bajo inicial, alto mantenimiento | Portable pero duplica chat/render/model | Riesgo de deriva y de no paridad | Sólo fallback/prototipo |
| D. Remote Device/Phone Remote | Alto para agentes remotos si ya hay desktop | Bajo para usar, pero requiere desktop activo | LAN/VPN/self-hosted gratis; dependencia de escritorio | No multiusuario ni chat central; desktop siempre encendido | Complemento, no principal |
| **E. Híbrida** | **UI/contratos compartidos + servidor que reutiliza core + PWA propia** | **Medio/alto, por fases** | VPS barato/Oracle free candidato; portabilidad de datos | Controlable con tenant/sandbox/Safari; más trabajo real | **RECOMENDADA** |

## 6. CHATSY SERVER y hosting (addenda 01/02)

Detalle completo en [CHATSY_SERVER_HOSTING_AND_HEADLESS_ARCHITECTURE.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_SERVER_HOSTING_AND_HEADLESS_ARCHITECTURE.md>).

- **CHATSY SERVER no existe hoy.** El main actual no es Node puro: 193 archivos importan Electron, Vault importa `safeStorage`, DB usa `application.getPath`; `createScopedCredential` no es autenticación humana. Se requiere extracción de `server-core`, no `xvfb` ni Electron oculto. Empezar por un vertical (auth→modelos→chat→stream→persistencia), con DB SQLite/volumen por tenant; no añadir `tenant_id` a cientos de tablas en MVP.
- **Aislamiento:** hijo separado del padre en DB, archivos, Vault, preferencias, cuotas, sesiones; workers agénticos en contenedor por sesión sin host/Docker socket, cgroups, read-only, egress allowlist y HOME propio. Work desactivado por defecto al hijo; nunca IPC/terminal/Vault/host filesystem directos a Internet.
- **Hosting:** Oracle Cloud Always Free `VM.Standard.A1.Flex` (ARM64) = **2 OCPU/12 GB RAM**, 200 GB block, 10 TB/mes salida, **$0** dentro de límites; capacidad limitada y reclamación idle; no SLA. Es **candidato inicial para un piloto familiar**, con backups/export/migración. Hetzner CPX22 2vCPU/4GB €16.99/mes +IPv4 €0.50 +20% backup ≈€20.89/mes ex-VAT; CPX32 4/8/160 €30.49 + extras ≈€37.09/mes; ARM CAX11/CAX21 listadas más baratas pero no disponibles en la página al consultar. Cloudflare Pages estático $0/ilimitado (requests estáticos); Caddy en VPS es fallback sin tercero. Alternativa Contabo promocional desde €5.76 (verificar plazo/IVA).
- **CHATSY HOME opcional:** provider privado autenticado (WireGuard/VPN/túnel) fuera del host; si no responde, SERVER sigue con providers externos y Work permitidos; **no hay fallback automático de datos clínicos** a terceros. El preset actual `chatsy-home` es OpenAI-compatible, no un daemon; no confundirlo.
- **Agentes headless (documentación):** OpenCode `opencode run`/`--standalone`, MIT, arm64 package publicado; Codex `codex exec` Apache-2.0, arm64 package publicado, revisar ToS de login/suscripción; Mistral Vibe `vibe -p --output json`, Apache-2.0, wheel manylinux aarch64; Command Code `cmd -p` documentado pero npm **UNLICENSED** y ARM64 no verificado -> no base del MVP; Pi Durable es paquete interno Node-only (57 archivos, sin Electron) pero falta driver/adaptador server; ACP/MCP/Skills selectivos, no catálogo completo. **Nada de esto se ejecutó en Oracle/ARM64.**
- **Actualizaciones:** SERVER imagen versionada/migraciones/backup; PWA SW versionado+update prompt; STUDIO updater local independiente. No usar una app antigua contra API nueva sin ventana de compatibilidad.

## 7. Matriz de evidencia y clasificación

La matriz funcional está en [CHATSY_PWA_CAPABILITY_MATRIX.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_PWA_CAPABILITY_MATRIX.md>).

| Estado | Qué aplica aquí |
|---|---|
| **VERIFICADO** | Identidad/commits/licencias; ausencia de PWA/web-core en main; PRs cerrados; métricas de imports y tamaño; bundles/gzip; POC compilado y medido en Chrome headless; hashes; Phone Remote docs/código y precios oficiales consultados |
| **INFERIDO** | RAM mínima del servidor; tamaños de PWA real futura; rendimiento relativo del host; que la extracción fijada sea suficiente; las cifras de esfuerzo son de fase, no promesa |
| **NO VERIFICADO** | Safari/WebKit/iPadOS real, Android real, instalación OS, HTTPS público, Docker ARM64, Oracle A1 real con agentes, streaming bajo red móvil, tos de suscripciones, cumplimiento clínico |
| **NO IMPLEMENTADO** | CHATSY SERVER, CHATSY WEB operativa, auth multiusuario, tenant/sandbox, sync/central updates, TASTE en 0.4.1 (sólo diseño y código NOVA sin consolidar), OpenDesign en 0.4.1, runtime local server |

**Métricas de reuse:** ver `CHATSY_PWA_DEPENDENCY_ANALYSIS.md` §2 y §4 (25 filas de componente: 8 A, 8 B, 6 C, 2 D y 1 E según la clase primaria; no es un porcentaje del producto). El POC demuestra que un componente `@cherrystudio/ui` real compila sin Electron; no demuestra que todo el renderer sea web-ready.

## 8. Riesgos principales

Detalle de 22 riesgos en [CHATSY_PWA_RISK_REGISTER.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_PWA_RISK_REGISTER.md>). Top: fuga padre/hijo por datos/ID (R01), worker sin sandbox (R02), reintento del renderer/shims (R03), extracción main (R06), Oracle sin capacidad/SLA (R07), ARM64 no verificado (R08), claves/AGPL (R09/R10), Safari/iPadOS y suspensión de streams (R11/R12), cache clínica (R13), TASTE single-user (R21). No hay que exponer a Internet hasta probar tenancy/auth/sandbox: comenzar en LAN/VPN y backups.

## 9. Hoja de ruta recomendada

Detalle en [CHATSY_PWA_IMPLEMENTATION_ROADMAP.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_PWA_IMPLEMENTATION_ROADMAP.md>).

**P0** (spikes ARM64/Oracle+Docker+SQLite, vertical Node headless, sandbox, Safari real, exact extraction inventory) → **P1** (shared UI/contrato/chat-core/adapters) → **P2** (SERVER+auth/tenant+stream/persistencia/backups) → **P3** (PWA chat MVP en tableta real). **P4** historial/proyectos/memoria/TASTE re-diseñado; **P5** Work remoto/agentes/MCP/Skills/voz/cámara; **P6** validación multiplataforma y seguridad. Gates: sin ARM64/extracción no P2; sin sandbox no Work; sin TASTE rediseñado no P4 TASTE; sin Safari real no declarar cliente principal. No hay versiones/fechas asignadas.

## 10. Relación con MISSION 030-A

La auditoría anterior concluyó **SELECTIVE COMPONENT REUSE ONLY** para Locode: no era una app/motor a integrar en CHATSY WORK. Se mantiene. Para CHATSY WEB/PWA no se propone importar Locode como runtime de navegador; sus módulos TS puros no cambian la conclusión de esta misión. Cualquier evaluación posterior de `MultiStrategyEditEngine`/verificador es complemento de servidor/Work y queda fuera del MVP PWA.

## 11. Cierre

**Recomendación:** aprobar sólo P0 (espigas) y un diseño web-first híbrido compartido; no iniciar implementación definitiva de PWA/SERVER sin autorización. **CHATSY WEB puede convertirse en el cliente principal** para conversaciones y uso cotidiano conectado, pero **no reemplaza hoy a STUDIO** en ejecución local/offline avanzada; la paridad debe construirse por capacidades y evidencia, no declararse. **CHATSY HOME no es requisito**. El riesgo principal no es el tamaño del frontend, sino extraer un servidor multiusuario seguro y demostrar Safari/iPadOS + ARM64.

**Entregables:** este informe + matriz upstream, dependencias, tamaño, capacidades, arquitectura, roadmap, riesgos, hosting/headless y `SHA256SUMS.txt`. Todo en `C:\Azuara\CHATSY_AUDITS\MISSION_031A`, sin modificar producción ni desplegar.
