# CHATSY PWA — ANÁLISIS DE TAMAÑO Y MEDICIÓN EXPERIMENTAL

**Misión:** 031-A · DIESEL · addenda 01 y 02
**Estado:** medido en Windows local + prototipo aislado; no es una medición de red real ni de Safari/iPad.

## 1. Artefacto auditado y método

Archivo: `C:\Azuara\CHATSY_AUDITS\MISSION_031A\artifacts\CHATSY-STUDIO-0.4.1-win-x64-portable.zip`
Tamaño: **449,461,204 bytes** = 428.64 MiB (≈449.46 MB decimal; coincide con los ~449 MB informados).
SHA-256: **`960e0e766ff7ae238b784f32f8b701652819fc81449fc8a84f9e6f845b8fd58d`**
Versión del ejecutable: `0.4.1.0`; `chatsy-portable.json`: distribución `portable-zip`.

Se copió el ZIP a un directorio de auditoría y se extrajo sin ejecutar la app. Después se extrajo `resources/app.asar` con `@electron/asar` y se leyó su header para separar archivos empaquetados de los `unpacked`. Las cifras se generan con `evidence/size-breakdown.cjs` y están en `evidence/size-breakdown.json` y `evidence/size-breakdown.log`.

| Vista física | Archivos | Bytes | MiB |
|---|---:|---:|---:|
| ZIP portable | — | 449,461,204 | 428.64 |
| Contenido extraído | 1,404 | 1,117,326,475 | 1,065.51 |

El ZIP es comprimido; el árbol extraído es lo que realmente ocupa la instalación. La suma de archivos del header ASAR no coincide byte-a-byte con el tamaño del contenedor porque el archivo incluye header/metadatos de 20,519 entradas; se documentan ambas medidas.

## 2. Desglose real del artefacto portable

### 2.1 Bloques principales

| Bloque | Bytes | MiB | Detalle verificado |
|---|---:|---:|---|
| Runtime Electron/Chromium en raíz | 324,199,493 | 309.18 | 22 archivos: exe, paks, ICU, DLLs, snapshots, licencias |
| `resources` (todo) | 788,449,164 | 751.92 | incluye app.asar, app.asar.unpacked y otros recursos |
| `locales` | 4,578,063 | 4.37 | 6 archivos de localización de Chromium |
| `docs` | 99,755 | 0.10 | documentos empaquetados |
| **Total** | **1,117,326,475** | **1,065.51** | 1,404 archivos |

**Componentes dentro de “Electron raíz”**: `CHATSY STUDIO.exe` = **251,082,752 bytes (239.45 MiB)**; `dxcompiler.dll` 24.59 MiB; `resources.pak` 12.61 MiB; `icudtl.dat` 10.32 MiB; `LICENSES.chromium.html` 5.45 MiB; `vk_swiftshader.dll` 5.20 MiB; `d3dcompiler_47.dll` 4.53 MiB; `ffmpeg.dll` 2.95 MiB; `vulkan-1.dll` 0.91 MiB; snapshots ~1.1 MiB; chrome paks ~1.43 MiB; el resto licencias/metadata. En un build Windows de Electron, Chromium/V8/Node/EL código de Electron están integrados en el ejecutable; el ZIP **no permite atribuir separadamente** cuánto de los 239.45 MiB corresponde a cada subcomponente. Se reporta como electrón/Chromium/V8/Node core, no como una medición separable inventada.

### 2.2 `resources`

| Componente | Bytes | MiB | Notas |
|---|---:|---:|---|
| `resources/app.asar` físico | 233,399,079 | 222.59 | contenedor; payload empaquetado sumado = 228,700,747 B (218.11 MiB) |
| `resources/app.asar.unpacked` | 543,147,406 | 517.99 | 1,097 archivos, binarios y módulos nativos |
| Otros recursos de `resources` | 11,902,679 | 11.35 | branding, data, terminal, skills, etc. (diferencia con el total) |

**Payload empaquetado dentro de app.asar** (header ASAR; archivos `unpacked` no cuentan aquí):

| Bucket | MiB | Comentario |
|---|---:|---|
| `node_modules` (JS empaquetado) | 97.55 | dependencias JS de main/renderer/utilidades |
| `out/renderer` | 88.09 | 4,300 archivos: JS, CSS, wasm, fuentes e imágenes del renderer |
| `out/main` | 31.09 | main bundle e integraciones de servicios |
| `plugins` | 0.65 | plugins integrados |
| `out/utility-process` | 0.48 | utility processes |
| `out/preload` | 0.21 | preload bundle |
| otros | 0.04 | licencias/manifiestos/config de test |

### 2.3 Binarios y toolchains `app.asar.unpacked`

Los grupos mayores (no son necesarios en el navegador):

| Grupo | MiB | Para qué existe / por qué queda servidor |
|---|---:|---|
| `resources/binaries/win32-x64/mise.exe` | 129.13 | gestor de toolchains aprovisionado por CHATSY |
| `.../bun.exe` | 109.94 | runtime JS para herramientas/agentes |
| `.../git/` | 92.46 | Git portable (366 archivos) |
| `@napi-rs/canvas-win32-x64-msvc` | 37.02 | canvas nativo |
| `@microsoft/mxc-sdk` | 36.20 | runtime nativo de sandbox/computer-use, dependiente de Windows |
| `.../uv.exe` | 30.33 | Python tool manager |
| `@img/sharp-win32-x64` | 18.89 | imágenes |
| `@cursor/sdk-win32-x64` | 10.31 | runtime de agente/CLI |
| `resources/chatsy-branding` | 9.54 | iconos/recursos de marca |
| `@firecrawl/anydoc-win32-x64-msvc` | 7.94 | conversión documental |
| `@node-datachannel/win32-x64-msvc` | 7.11 | WebRTC/data channel |
| `rg.exe` | 5.16 | búsqueda general |
| `resources/data` | 4.78 | datos empaquetados |
| OCR, `node-pty`, photon, `better-sqlite3`, quickjs-wasi, koffi, pi-tui, registry-js, screenshots, `sqlite-vec`, escritorio, etc. | resto | dependencias nativas/de escritorio |

**Lo que quedaría exclusivamente en servidor** si CHATSY WEB es un cliente PWA: `better-sqlite3`/SQLite, Vault/cifrado, provider calls, filesystem, `node-pty`/terminal, agent runtime y toolchains de código, MCP, skills, Git, analytics local del servidor, backups y (si se adopta) runtime llama.cpp/GGUF. **No** se enviarían al navegador los ejecutables, DLLs, binarios de toolchain ni `node_modules` de main. La PWA sólo necesita el shell renderer y sus dependencias web.

## 3. Tamaño del renderer de escritorio: no es el tamaño de la PWA

El `out/renderer` extraído de v0.4.1 pesa **92,363,930 bytes (88.09 MiB)**, con 4,300 archivos. La suma de su compresión gzip nivel 9 individual es:

| Tipo | Archivos | Bytes sin comprimir | Gzip (aprox. transferencia) |
|---|---:|---:|---:|
| JS | 4,161 | 65,774,865 | 20,767,009 bytes gzip |
| CSS | 11 | 786,191 | 133,620 bytes gzip |
| otros (wasm, etc.) | 128 | 25,802,874 | 11,037,288 bytes gzip |

El script `evidence/size-breakdown.json` registra los bytes gzip y archivos; la suma sin comprimir del renderer es 92,363,930 B (88.09 MiB). Se usan los bytes gzip para estimar transferencia, no como “tamaño del paquete”. Los mayores trozos incluyen `merman_wasm_bg-*.wasm` 15.05 MiB (gz 5.73 MiB), `plantUml.worker-*.js` 3.70 MiB (gz 1.08 MiB), previews de RTF/PowerPoint/XLSX y workers PDF; son **lazy/asociados a features**, no necesariamente carga inicial de Chat.

### 3.1 Carga inicial del build desktop existente (no es PWA)

El `windows/main/index.html` real de v0.4.1 contiene **535 scripts JS referenciados (533 modulepreload + entry) y 6 hojas CSS** y dos imágenes referenciadas. Medido sobre los archivos de `out/renderer` resueltos desde ese HTML:

| Recurso inicial | Archivos | Bytes sin comprimir | Gzip nivel 9 |
|---|---:|---:|---:|
| JS | 535 | 6,806,301 | 2,221,804 |
| CSS | 6 | 549,333 | 93,617 |
| imágenes (`logo*.png`, favicon?) | 2 | 1,872,082 | 1,827,078 |
| HTML | 1 | 48,174 | — |
| **Total referenciado inicial** | — | **9,227,716** | **4,142,499** (≈3.95 MiB) |

El PNG de logo aporta 1,848,151 B sin comprimir y 1,803,295 B gzip; los chunks iniciales mayores son `FileIcon` 883,611 B, `useNativeFullscreen` 510,988 B, `release-metadata` 489,094 B, CSS 436,427 B y markdown 403,657 B. Esa cifra **no es una meta de PWA**: es la línea base que evidencia que no conviene cargar el grafo desktop completo. El detalle está en `evidence/index-initial-size.txt`.

## 4. Prototipo experimental aislado: qué se midió realmente

Se creó `poc-pwa/` (fuera de producción, sin credenciales ni red de proveedores), con:

- React 19 + Vite 8 + TypeScript;
- un **`Button` real de `cs-v041-src/packages/ui/src/components/primitives/button.tsx`**, importado desde el snapshot; el alias de utilidades se resolvió al snapshot; no se usó Electron;
- Manifest con `display: standalone`, iconos 192/512, theme/background, scope/start URL;
- Service Worker propio con precache del shell y del bundle generado, y cache runtime;
- 2 modelos sintéticos (selector) y streaming local palabra a palabra con `ReadableStream`, cancelación con `AbortController`/botón Detener;
- UI responsive con área segura, layout 820×1180 y 390×844, Safe-area CSS, botones táctiles.

### 4.1 Construcción y archivos

`node node_modules/vite/bin/vite.js build` → **exit 0**, 1,666 módulos transformados, sin Electron. Salida final:

| Archivo | Bytes | Gzip nivel 9 | Nota |
|---|---:|---:|---|
| JS principal (un chunk) | 258,625 | 80,914 | Vite lo reporta ≈81.9 kB gzip |
| CSS | 151,101 | 24,370 | theme + utilidades usadas |
| HTML | 1,060 | 492 | entrada generada |
| icon-192.png | 81,942 | 81,978 (gzip no ayuda) | icono de identidad del snapshot |
| icon-512.png | 499,229 | 496,518 | maskable |
| manifest | 681 | 338 | |
| service worker | 1,215 | 554 | no cacheado por sí mismo en shell |
| **Total dist** | **993,853** | **685,164** | 7 archivos; *no incluye* cache HTTP del navegador |

El precache del service worker (HTML, manifest, los dos iconos, JS y CSS) suma **993,698 B / 685,102 B gzip**; es una medición de build de POC, no del CHATSY real. La PWA real tendría mucho más contenido (markdown, i18n, KaTeX, CodeMirror, previews), y debería lazy-load por ruta y por capacidad.

### 4.2 Prueba con navegador real

Herramienta: Google Chrome **159.0.8154.113** headless vía Playwright, loopback `http://127.0.0.1:4179` (no hay HTTPS público). Dos viewports: iPad 820×1180 DPR2 y teléfono 390×844 DPR1. Resultados en `evidence/poc-browser-measurements.json`, capturas `evidence/poc-ipad-*.png`, `evidence/poc-phone-*.png`.

| Evidencia | iPad | Teléfono |
|---|---|---|
| Navegación local inicial | 91.7 ms | 67.2 ms |
| `manifest.webmanifest` | HTTP 200, `standalone`, 3 iconos (192 any, 512 any/maskable) | igual |
| Service Worker | activo y controlando la página | activo y controlando |
| Overflow horizontal | false | false |
| Opciones de modelo | 2 | 2 |
| Streaming sintético y Detener | texto parcial 24→25 caracteres; botón Enviar vuelve; sin errores | 24→34; mismo resultado |
| Offline | `context.setOffline(true)` + reload ⇒ render del shell desde cache, SW controla, body no vacío | igual |
| Errores de consola/página | 0 | 0 |
| JS heap usado (CDP) | 5,145,992 B (≈4.91 MiB) | 5,111,920 B |
| RSS del grupo de procesos Chrome de la prueba | 358,539,264 B (≈342.0 MiB) | 359,202,816 B |

**Límites de la medición:** son tiempos loopback y sin red móvil; no predicen latencia real. El RSS es el grupo de procesos Chromium headless completo (browser+renderer+GPU/red), no RAM de una iPad ni de un WebView; sirve como orden de magnitud para no prometer “RAM mínima” sin medir dispositivo. `navigator.onLine` permaneció `true` aun con el tráfico bloqueado en headless, por lo que **no debe usarse como prueba de conectividad**: la PWA debe detectar fallos de fetch/SSE y usar estado del servidor. `context.setOffline` sí bloqueó la red y la recarga offline sólo pasó cuando el SW precacheó el JS/CSS y usó `ignoreVary:true`; la primera versión sin precache falló y quedó documentada en el log de construcción. No se probó instalación real iOS/Android ni Safari/WebKit.

## 5. Estimación de la PWA real (INFERIDO, no medido)

No se compiló una PWA de CHATSY completo; por tanto no hay tamaño final honesto. Lo que se sabe:

- una PWA de chat compartida sólo debe incluir el **shell de chat**, no `out/main`, `out/utility-process`, Electron raíz ni toolchains;
- si se reutilizan todas las librerías UI/diff/markdown del renderer desktop sin lazy-load, el techo inicial observado es grande: 535 chunks JS y ≈4.14 MB gzip en la página `windows/main/index.html`. Una entrada PWA separada debe empezar en un conjunto pequeño y cargar editor, markdown, KaTeX, CodeMirror, previews y agentes bajo demanda;
- en el prototipo, un shell con React+tailwind+un Button real cabe en ~0.99 MB sin comprimir / ~0.69 MB gzip, de los cuales medio MB son iconos; es sólo una prueba de que **es técnicamente posible**, no una promesa de tamaño del producto;
- caché offline razonable: shell HTML/CSS/JS/iconos + chunks de la ruta Chat; no cachear por defecto conversaciones clínicas, imágenes subidas, tokens, respuestas API ni todo `out/renderer`. La UI debe mostrar tamaño de caché y permitir limpiar. La medición final se hará con build real y Lighthouse/WebPageTest en 4G y Safari.

## 6. Conclusión de tamaño

**El artefacto de 449 MB no es el precio de la PWA.** Es fundamentalmente Electron/Chromium (≈309 MiB extraídos), toolchains nativas y binarios de agente (≈362 MiB de mise/bun/git/uv y otros) más un renderer/empaquetado JS amplio. Una PWA bien delimitada no incluye Electron, binarios de toolchain, SQLite nativo, Vault ni LLM local. No hay base empírica para fijar un presupuesto de tamaño definitivo antes de construir el shell compartido; el prototipo demuestra sólo un orden de magnitud de 1 MB para un chat sintético mínimo y un baseline desktop de ~4.1 MB gzip inicial que conviene reducir con entrada web propia.
