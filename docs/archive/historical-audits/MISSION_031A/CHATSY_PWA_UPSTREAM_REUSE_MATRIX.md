# CHATSY PWA — MATRIZ DE REUTILIZACIÓN UPSTREAM

**Misión:** 031-A · DIESEL · addenda 01 y 02
**Fecha de consulta:** 2026-12-23 · America/Mexico_City
**Estado:** auditoría read-only; no se modificó ni desplegó nada.

## 0. Fuentes fijadas

| Fuente | Identidad | Uso |
|---|---|---|
| Cherry Studio upstream actual | `C:\Azuara\CHATSY_AUDITS\MISSION_031A\upstream-main`; `main` `bebd19a2693df9b3e100c4dae7185dc0b8f00956`, `CherryStudio 2.2.11` | evidencia de estado actual y trabajo web/móvil |
| CHATSY 0.4.1 | snapshot inmutable `cs-v041-src` de `105c48fb375bc8e83649fc434a808e19eb38d499`; `package.json` 0.4.1 | baseline de producto; el worktree vivo de NOVA estaba siendo modificado (0.4.2) y **no** se usó como versión 0.4.1 |
| Base upstream de CHATSY | tag `upstream-v2.2.10` = `0621bfa4faa18e20ebb053825ed73731bf60d126` | base de dependencias y trabajo CHATSY |
| App móvil oficial | clon `upstream-mobile`; [CherryHQ/cherry-studio-app](https://github.com/CherryHQ/cherry-studio-app) `main` `0d688c4ad9dc0d45011d8f987ec9527e31046de6`, `0.7.2` | implementación móvil oficial, no PWA |
| API GitHub | consultas del 2026-12-23 | metadatos de repositorios, PRs, issues y ramas |

`U:` abrevia `upstream-main`, `C041:` el snapshot `cs-v041-src`. Las líneas son las del archivo en ese commit.

## 1. Licencias y obligaciones

- **Cherry Studio upstream:** AGPL-3.0; `U:LICENSE:1-...`; GitHub API `agpl-3.0`. El proyecto raíz no declara `license` en `package.json`; la licencia está en el archivo `LICENSE`.
- **CHATSY Studio 0.4.1:** `package.json` declara `AGPL-3.0-or-later`; incluye la misma familia de código Cherry/AGPL. No es un fork MIT.
- **Cherry Studio App:** AGPL-3.0, repositorio público; la app se distribuye por App Store/Google Play. Usar código del cliente móvil nativo también es uso AGPL, no una vía para “hacer propietaria” la PWA.
- **Paquetes internos de UI/IA:** `@cherrystudio/ui`, `aiCore`, `provider-registry`, `remote-protocol`, `remote-transport`, `file-preview` declaran **MIT** en sus manifiestos; `sandbox` es privado y no declara licencia (se considera parte del producto AGPL). Una licencia MIT de una librería no cambia la licencia del conjunto CHATSY.
- **Obligación práctica (no es asesoría jurídica):** servir una versión modificada de CHATSY vía red activa el artículo 13 de AGPL: hay que ofrecer a usuarios remotos el código fuente correspondiente de la versión desplegada. El repositorio público de CHATSY y el de CHERRY no contienen automáticamente el código del `CHATSY SERVER` nuevo. Debe existir un repositorio/paquete de fuentes para la release servida, avisos, licencias de terceros y un proceso de build reproducible. Cualquier licencia o términos de API de agentes/proveedores externos es adicional y separada.
- **Marca/identidad:** Cherry Studio y sus iconos pertenecen a sus titulares; reutilizar el icono de `cs-v041-src/build/icon.png` en una POC local no es autorización para publicar una app con marca de terceros. CHATSY debe usar su identidad propia y un aviso de proyecto derivado.

## 2. ¿Existe una PWA o web app upstream utilizable?

### 2.1 Estado VERIFICADO

1. **No hay PWA en `main` actual:** `git grep -n -i 'serviceWorker.register\|manifest.webmanifest\|vite-plugin-pwa\|workbox-build'` en `upstream-main` no devuelve implementación de producto. Las menciones a service workers encontradas son restricciones de Mini Apps o limpieza de datos de sesión, no una PWA de CHATSY.
2. **No existe `packages/web-core` en `main`:** el directorio no está en el checkout `bebd19a2…`; `git grep web-core` no encuentra implementación. Los paquetes actuales incluyen `packages/ui`, `aiCore`, `provider-registry`, `remote-protocol`, `remote-transport`, `file-preview`, `gen-ui-protocol`, `web-search`, entre otros, pero no un shell web oficial.
3. **Hubo un intento público amplio, cerrado y no fusionado:** la serie de PRs #22041/#22050/#22053/#22062 fue reemplazada por la stack #22426–#22428; todos están `closed`, `merged: false`. El 2026-10-28 el mantenedor indicó: “la Web edition (#21728) lands in the enterprise repository first, and the community code is not changed for now. This stack stays open as a draft for reference and is not to be merged.” Después se cerraron el 2026-11-24. **No es código entregable actual**; sirve como evidencia de esfuerzo y pitfalls.
4. **Issue #21728 sigue abierta:** “Cherry Studio Web client”; era una dirección empresarial con milestone v2.3.0, no una release comunitaria disponible. El comentario de triage del 2026-10-15 dice que faltaban decisiones de alcance, base de datos/transporte/tenancy, clasificación de datos, cuotas y retención.
5. **App móvil oficial existe, pero es nativa:** `cherry-studio-app` usa Expo/React Native, `main` de paquete `index.ts`, app `0.7.2`, licencia AGPL. No es el renderer Electron y no publica target PWA. `app.json` tiene `web.output: "static"` y `react-native-web` como dependencia, pero **no** hay scripts web, `manifest.webmanifest` ni service worker en el repo (grep). Tener React Native Web no equivale a PWA.
6. **Remote/Phone Remote sí está implementado:** no es una PWA; es una extensión de control remoto para el escritorio, actualmente consumida por la app móvil nativa y el protocolo `remote-protocol`/`remote-transport`.

### 2.2 Los PRs web-core: qué intentaron y qué enseñan

| PR | Alcance | Tamaño | Estado | Lección para CHATSY |
|---|---|---|---|---|
| #22041 | Capa de datos en browser Core Worker; `@sqlite.org/sqlite-wasm`, OPFS por cuenta, WAL/savepoints, migraciones; harness Playwright Chromium/WebKit/Firefox | 45 archivos, +2011/-1 | closed, no merged; reemplazado por #22427 | Demuestra que SQLite/WASM es posible, pero requiere sustituir better-sqlite3, OPFS y locks; no es trivial |
| #22050 | Chat en el Core Worker: AiStreamManager/AiService sin onInit desktop; reemplazos de features desktop; shims browser de electron, fs, path, crypto, buffer, sharp | 34 archivos, +842/-26 | closed, no merged | La capa chat se puede aislar, pero hubo que deshabilitar skills, built-in tools, agent sessions, channels, archivos, búsqueda, CLI/ollama, trazas, devtools, imágenes |
| #22053 | Bridge del preload desktop sobre `postMessage`; emular `ipcMain/ipcRenderer` y servicios DataApi/Cache/Preference; sólo `ai.stream.*` de IpcApi | 29 archivos, +703/-159 | closed, no merged | Un puente tipo Electron es mucho trabajo y una superficie de ataque; CHATSY SERVER debe exponer APIs tipadas, no IPC crudo |
| #22062 | App web con `vite.app.config.ts`, usa el renderer desktop sin cambios, `dist/app`, entrypoint y seeders; sidebar/settings limitados | 25 archivos, +467/-66 | closed, no merged; reemplazado por #22428 | Incluso el intento de reutilizar el renderer casi completo necesitó ~4,000 líneas nuevas y shims, y dejaba features accesibles pero no soportadas |
| #22426/#22427/#22428 | Stack de specs y rebase del web-core; M0 datos, M1 chat+app, M2 agente, M5… | specs 21 archivos; chat/app 98 archivos, +2285/-140 | closed, no merged (2026-11-24) | No hay base oficial mantenida que CHATSY pueda actualizar; portar el prototipo sería fork de un fork |
| #17315 | “desktop remote WebUI extension”: SPA propia en `/webui` servida por Electron main, Data API+SSE, acceso con access key | 45 archivos, +17474/-3 | **open**, unmerged desde 2026-07-23 | Extensión remota, no producto standalone. El mantenedor respondió el 2026-07-26 que no había planes de Web UI; el autor mantiene su fork. No es upstream reutilizable |

### 2.3 Implementaciones comunitarias encontradas

| Repo | Qué es | Evidencia y riesgo |
|---|---|---|
| [jq470/cherry-studio-web](https://github.com/jq470/cherry-studio-web) | Overlay para exportar la app móvil oficial a SPA (base antigua `cherry-studio-app` 0.5.4); shims de sqlite-wasm, filesystem, MMKV, webview y CORS proxy | README declara smoke test de UI/onboarding/SQLite, pero **no** stream real, Markdown/KaTeX ni API keys; no tiene `license` declarada en la API; repo pequeño, reciente, 2 estrellas. **NO VERIFICADO** como base. No es PWA ni comparte renderer desktop |
| [Terrarch/aeon-cherry-studio-ios-android-infinity](https://github.com/Terrarch/aeon-cherry-studio-ios-android-infinity) | README se anuncia “PWA” para Cherry Studio | Repo de ~3 KB, sin licencia declarada, README apunta a otro nombre; no hay implementación auditable. **NO VERIFICADO / no usar como evidencia** |

Conclusión upstream: **no existe una solución upstream comunitaria mantenida, licenciada claramente y aprovechable que evite construir el cliente web**. La app móvil oficial es una referencia de UI/negocio y una consumidora del protocolo remoto, no un renderer reutilizable. El material de web-core puede estudiarse como referencia, pero no está en `main` y no debe presentarse como “web oficial”.

## 3. Capas upstream realmente reutilizables

La evidencia completa de métricas está en [CHATSY_PWA_DEPENDENCY_ANALYSIS.md](<C:/Azuara/CHATSY_AUDITS/MISSION_031A/CHATSY_PWA_DEPENDENCY_ANALYSIS.md>). En resumen:

| Paquete/archivo upstream | Qué contiene | Electron directo | Node builtin | Uso recomendado para CHATSY WEB/SERVER |
|---|---|---:|---:|---|
| `@cherrystudio/ui` `packages/ui` | 1,891 archivos prod., 61,981 líneas; primitivas Radix, markdown, CodeMirror, theming, iconos; también exporta condición `react-native` | 0 | 0 | **REUSE UPSTREAM** directo en PWA; compilable sin Electron (también lo usa la app móvil) |
| `@cherrystudio/ai-core` | 49 archivos, 6,665 líneas; AI SDK providers | 0 | 0 | **REUSE UPSTREAM** en servidor; no llamar desde browser con claves |
| `@cherrystudio/provider-registry` | 179 archivos, 20,585 líneas; catálogo y datos | 0 | 1 archivo con builtin | **REUSE UPSTREAM**; usar build `./data` en web si procede |
| `@cherrystudio/remote-protocol` | 25 archivos, 2,062 líneas; contrato remoto | 0 | 0 | **REUSE UPSTREAM** si se ofrece Phone Remote opt-in; no es API principal de CHATSY WEB |
| `@cherrystudio/remote-transport` | 8 archivos, 761 líneas; Noise/RPC/transporte | 0 | 0 | **REUSE UPSTREAM** para transporte remoto, no para autenticación de cuentas |
| `@cherrystudio/file-preview` | 81 archivos, 11,542 líneas; previews React | 0 | 0 | **REUSE UPSTREAM** en PWA para previews; no incluye por sí solo filesystem |
| `@cherrystudio/gen-ui-protocol` | 11 archivos, 1,022 líneas | 0 | 0 | **REUSE UPSTREAM** |
| `@cherrystudio/web-search` | 29 archivos, 2,169 líneas | 0 | 0 | **REUSE UPSTREAM** sólo en servidor/por proveedor; no meter claves en browser |
| `src/shared` | 431 archivos productivos, 58,046 líneas; contratos TS | 0 | 0 | **REUSE UPSTREAM** cuando no contengan supuestos de plataforma; revisar por módulo |
| `src/preload` | 8 archivos, 2,013 líneas; `ipcRenderer`/`contextBridge` | 7 archivos | 0 | **ADAPTABLE CON CUIDADO**; no copiar como “API web” |

## 4. Phone Remote / Device Connections: qué resuelve y qué no

### 4.1 Funcionalidad verificada

`U:docs/website/content/i18n/english/pre-basic/settings/device-connections.md:5-89` y `U:docs/website/content/mobile/remote-chat.md` documentan:

- **Phone Remote** empareja un teléfono con *esta computadora*. La app móvil oficial puede ver/crear/continuar sesiones de agente en el escritorio, manejar aprobaciones y, si se concede `configuration`, importar providers/modelos. Las tareas se ejecutan en la computadora; el teléfono es el punto de control.
- Métodos: **Cherry Relay oficial** (requiere cuenta Cherry Flash), **LAN/VPN** gratis, o **self-hosted Relay** gratis en Cloudflare Workers/Docker/Bun. La documentación afirma que las tres vías usan cifrado extremo a extremo y se ligan al dispositivo emparejado; acceder al relay no concede acceso sin aprobación en el escritorio.
- `RemoteAccessService` existe en C041 (`src/main/services/remoteAccess/RemoteAccessService.ts`), `OfficialRelayAccessService` y `packages/remote-protocol`/`remote-transport`; no es una función nueva a construir desde cero.
- El protocolo de autorización sólo modela capacidades `configuration` y `agent` (`U:packages/remote-protocol/src/authorization.ts:5-22`). No es un protocolo de conversaciones genéricas, historial completo, archivos, proyectos ni cuentas multiusuario.
- **VERIFICADO en la doc oficial:** el teléfono puede seguir usando el escritorio; “¿funciona con la computadora dormida? No. Las tareas corren en la computadora…”. El uso de Relay oficial exige suscripción Cherry Flash; LAN/VPN y self-hosted no la exigen, pero requieren red alcanzable y el escritorio activo.

### 4.2 Veredicto sobre la alternativa D

- **Sí puede funcionar sin Cherry Cloud/CherryIN** usando LAN/VPN (p. ej. WireGuard/Tailscale externo) o relay propio, y la documentación expresa que LAN/self-hosted funcionan sin cuenta ni suscripción. No verifiqué ejecutando Relay/Docker; es afirmación de documentación + código presente.
- **No es suficiente como arquitectura principal** bajo los addenda: exige CHATSY Studio (o un host compatible) encendido, no provee acceso PWA propio, no resuelve PWA sin desktop, no aporta persistencia central multiusuario, no separa cuentas y no ofrece CHATSY SERVER headless. Además `agent`/`configuration` no son todas las capacidades de chat/archivos/TASTE.
- **Uso recomendado:** capacidad opcional `CHATSY WORK remoto` / Phone Remote companion, aprovechando protocolo y agentes del desktop o de CHATSY SERVER; no es el backend principal de CHATSY WEB.

## 5. Paquetes upstream que NO resuelven la PWA

- **`packages/sandbox`** es privado, licencia no declarada y depende de `@microsoft/mxc-sdk`; no es una solución cross-platform de navegador. No equivale a un sandbox de VPS ni se ejecuta en Safari/iOS.
- **Mini Apps/Webviews** de CHATSY dependen de Electron `<webview>`/protocolos y no forman una PWA reutilizable.
- **`@cherrystudio/system-speech`, `node-pty`, `sqlite-vec`, `sharp`, `@napi-rs/canvas`** son nativos o de escritorio; se quedan en servidor/Studio y no se cargan al cliente web.
- **La app móvil oficial** contiene mucha lógica de producto útil (pantallas, modelos, agentes, comandos); copiarla dentro del renderer web sería AGPL y React Native a Electron/Web; no es la vía de máximo reuse con CHATSY Studio. Para la primera PWA, usar los paquetes UI/AI y contratos compartidos, no el binario/nativo móvil.

## 6. Conclusión de la matriz upstream

**No hay PWA upstream madura que adoptar.** Lo reutilizable de forma directa son las librerías React/TypeScript sin Electron (UI, AI core, registry, diff/preview, protocolos y contratos). El renderer desktop no se puede “compilar como web” sin un gran trabajo de reemplazo de IPC/plataforma; los intentos upstream públicos lo confirman. La app móvil nativa no evita la PWA; Phone Remote es una capacidad complementaria valiosa, no el producto independiente que exige el addendum 02.

**Dictamen upstream:** construir CHATSY WEB con una **capa compartida de UI/contratos/servicios** y un **servidor headless nuevo que reutiliza servicios upstream**, no una PWA basada en fork del renderer Electron ni en los prototipos web-core cerrados.
