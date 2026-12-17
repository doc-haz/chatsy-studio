# CHATSY STUDIO — REVISIÓN INDEPENDIENTE DE LA AUDITORÍA

> Revisión técnica independiente de `CHATSY_STUDIO_MASTER_AUDIT.md` (NOVA).
> Documento de verificación, cuestionamiento y alternativas. **No implementa cambios ni modifica repositorios.**

| Campo | Valor |
|---|---|
| Fecha | 2026-12-17 |
| Objeto revisado | `CHATSY_STUDIO_MASTER_AUDIT.md` (1.511 líneas, NOVA) |
| Repositorios inspeccionados | `C:\Azuara\Chatsy Studio` (`doc-haz/chatsy-studio`), `C:\Azuara\Chatsy Studio Mobile` (`doc-haz/chatsy-studio-mobile`) |
| Upstreams consultados | `CherryHQ/cherry-studio`, `CherryHQ/cherry-studio-app` (API pública de GitHub, solo lectura) |
| Línea base local verificada | Desktop `21dd300ffb8b0ca9f59508b92a41bebb2a41225d` (`chatsy-development`) · Mobile `55e238f1bd75c49de3e4e4676b5a5d07a4e025ad` (`chatsy-development`) |
| Estado del árbol local | Desktop: sin cambios rastreados, con no rastreados preexistentes `.commandcode/` y el propio documento de auditoría · Mobile: limpio |
| Restricciones respetadas | Sin cambios de código, sin `git fetch`/`pull`, sin builds, sin tocar CHATSY HOME, sin borrar funcionalidades |
| Único artefacto creado | Este documento |

**Etiquetas usadas:** `✅ Confirmado` (verificado en código o en documentación oficial) · `⚠️ Cuestionado / parcial` · `❌ Error o desactualizado` · `🧪 Hipótesis / requiere verificación` · `➕ Hallazgo nuevo no cubierto por NOVA`.

---

## 1. Resumen ejecutivo

La auditoría de NOVA es **mayoritariamente correcta en inventario y línea base**, y acierta en su tesis central: la base de Cherry Studio (Desktop 2.2.8 y Mobile 0.7.1) es madura, no hay implementación propia de CHATSY HOME/MAGI/llama.cpp/GOAT, y el mayor riesgo estructural es la divergencia con un upstream muy activo. Sin embargo, **sobre-dimensiona varias tareas, contiene tres imprecisiones verificables y omite por completo la prioridad de retirada de la oferta comercial de suscripción**.

### 1.1 Veredicto sobre el informe de NOVA

| Área | Veredicto | Comentario |
|---|---|---|
| Inventario de arquitectura, proveedores, agentes, Skills, MCP, protocolo remoto y actualizaciones | ✅ Sólido | Las cifras clave y las rutas principales resisten la verificación estática. |
| Estado de los forks y sincronización con upstream | ⚠️ Desactualizado en el instante de esta revisión | Los refs locales daban 0/0, pero el `main` remoto de Desktop ya había avanzado (`6ecd3a2b`, PR #28544) durante la sesión. Hace falta `fetch` y no puede afirmarse "0/0" en vivo sin él. |
| Desalineación de versiones del protocolo remoto | ❌ Sobredimensionada | Mobile 0.13.0 **ya incluye** uploads, formularios declarativos, selección de modelo, tareas, resúmenes y Relay/QR v4. 0.14.0 solo añade avatares de agentes locales y conteo exacto de turnos; `remote-transport` 0.3.2 solo actualiza su dependencia de protocolo. Alinear es un bump menor + pruebas, no un bloqueo arquitectónico. |
| CHATSY HOME / llama.cpp | ❌ Planteamiento sobredimensionado | Desktop y Mobile ya permiten proveedores personalizados OpenAI-compatibles (incluidos gateways sin API key). Si CHATSY HOME expone el endpoint de llama.cpp, la integración es configuración + opcionalmente un preset de registro, no un adaptador nuevo ni un runtime nativo XL. |
| MAGI | ❌ Omisión de alcance | NOVA no analiza los roles Investigador/Razonador/Verificador. Existen agentes personalizados, subagentes, Skills, MCP y sesiones remotas suficientes para una primera implementación sin runtime nuevo. |
| Command Code GOAT / OpenCode | ❌ Investigación incompleta | "GOAT" no es un producto aparte: es el plan comercial de 10 USD/mes de Command Code con acceso a su Provider API oficial. El repo ya tiene el proveedor `commandcode` y el preset ACP `command-code`; OpenCode ya tiene proveedor y adaptador ACP con cuota Go. Es trabajo de validación/ToS, no de desarrollo de un adaptador nuevo. |
| Eliminación de la suscripción comercial de Cherry Studio | ❌ Omisión total | El informe no tiene tareas, riesgos ni gates para esta prioridad. Hay acoplamientos reales en Desktop y Mobile (pago, store-billing nativo, Alipay/Stripe, paywalls, modelo por defecto, secretos embebidos, Relay oficial). |
| Memoria compartida | ⚠️ Enfoque innecesariamente pesado | Antes de crear un dominio nuevo en `remote-protocol` o un almacén CRDT, puede cubrirse el caso principal usando Desktop como anfitrión canónico de las sesiones remotas y, para agentes locales de Mobile, un servidor MCP HTTP (capacidad ya soportada por Mobile). |
| Seguridad, privacidad y licencias | ⚠️ Bastante correcto, con omisiones | Se confirman tokens de proveedor en claro, CORS abierto, deep links con TODO de seguridad, `verifyUpdateCodeSignature: false`, descarga automática aunque `autoDownload` esté apagado y secretos de cliente embebidos en builds Mobile. Faltan estos dos últimos en la matriz de riesgos como riesgos propios. |
| Plan y coste | ❌ Demasiado amplio | 10 fases, ~50 tareas y 9 gates incluyen macOS/iOS no objetivo, runtime nativo llama.cpp, adaptador nuevo de CHATSY HOME y Relay/feed propios sin necesidad inmediata. |

### 1.2 Correcciones prioritarias a la conclusión de NOVA

1. **`design-tokens` de Mobile ya no se sincroniza desde Desktop** (error de NOVA): los tokens son propiedad de Mobile desde el fork de marca Vercel; `scripts/sync-desktop.ts` solo replica el catálogo de iconos. No hay contrato de tokens que "mantener" con Desktop.
2. **La comunicación Desktop↔Android no está bloqueada por el desfase de versiones**: el riesgo real es la falta de aceptación E2E en dispositivos y la dependencia del Relay oficial de una cuenta/entitlement Cherry Cloud. Actualizar `remote-protocol`/`remote-transport` en Mobile es bajo riesgo.
3. **CHATSY HOME debe tratarse como proveedor OpenAI-compatible externo**, no como un subsistema a construir dentro de Chatsy Studio. Si CHATSY HOME es dueño de llama.cpp, Chatsy Studio no debe empaquetar binarios ni modelos GGUF ni crear un `LlamaCppManager`: solo configurar el endpoint, descubrir modelos y validar streaming/tool calling/cancelación.
4. **MAGI puede resolverse como configuración de agentes/Skills + orquestación existente** (subagentes/delegación y sesiones remotas), sin runtime nuevo, hasta que el propietario fije un contrato que exija más.
5. **La retirada de la suscripción comercial es una línea de trabajo de primera clase**: debe separarse limpio de la cuenta Cherry Cloud, del proveedor gratuito `cherryai` y de la funcionalidad general. Hay que decidir si se conservan o retiran `cherryai`/`cherryai-subscription` y el Relay oficial.
6. **El plan debe reducirse**: Windows + Linux (Desktop) y Android (Mobile) primero; diferir macOS/iOS; feed propio mínimo (GitHub Releases o hosting estático equivalente); Relay propio solo si se necesita salir de LAN/VPN; sin runtime nativo llama.cpp; sin adaptador nuevo de CHATSY HOME.

### 1.3 Hallazgos nuevos relevantes (`➕`)

- **Proveedores personalizados OpenAI-compatibles ya operativos en ambas apps**: Desktop tiene asistente de creación de proveedor personalizado (`ProviderEditorDrawer`, endpoints personalizados); Mobile documenta proveedores personalizados y gateways sin API key (`authConfig.required`). Esto convierte CHATSY HOME en un caso de configuración validable desde el primer día.
- **El plan de actualizaciones descarga incluso con `autoDownload` desactivado**: `AppUpdaterService.performUpdateCheck()` llama a `downloadUpdate()` cuando hay actualización y `autoDownload === false`. NOVA lo menciona, pero no lo eleva a defecto de seguridad/UX a corregir en el fork.
- **Secretos de cliente Cherry embebidos en binarios Mobile**: `plugins/withCloudSigning.js` y `plugins/withDiagnostics.js` escriben `CHERRY_CLOUD_CLIENT_SECRET`/`CHERRYAI_CLIENT_SECRET` en `Info.plist` y en resources Android (`tools:keep`), y `app.config.ts` los aplica siempre. Son extraíbles de APK/IPA; NOVA lo anota en inventario pero no lo recoge en la matriz de riesgos R8/R2.
- **`AppUpdaterService` y `ProviderRegistryUpdaterService` dependen de URLs/versiones CherryHQ**: además del feed y firma, el catálogo remoto de modelos usa GitHub/GitCode de `CherryHQ`; cualquier rebranding debe decidir si sigue consumiendo ese catálogo público y cómo trata `REGISTRY_MIN_APP_VERSION` frente a su propio esquema de versión.
- **La retirada de la suscripción reduce riesgo y complejidad nativa**: permite eliminar el módulo nativo `modules/store-billing` (Swift/Kotlin + Play Billing/StoreKit), el checkout Alipay/Stripe, los `plugins/withAlipayQueries.js` y, si se retira la nube Cherry, los secretos embebidos y el grant de Relay oficial.

---

## 2. Alcance, método y limitaciones

- **Método:** inspección estática de solo lectura de ambos clones, `git status`/`git show-ref`/`git rev-list`, lectura de `package.json`, esquemas, servicios, plugins, workflows y documentación. Verificación de `main` remoto con la API pública de GitHub (sin `fetch`). Consulta puntual de documentación oficial pública de Command Code (plan GOAT) y OpenCode (Go) para desambiguar alcance.
- **No realizado:** builds, tests, E2E, instalación de dependencias, auditoría dinámica de seguridad, verificación de credenciales o servicios privados, revisión legal formal. Mobile no tenía `node_modules` instalado, por lo que no se ejecutó el código de Mobile.
- **No re-verificado en esta sesión:** la exactitud individual de cada estado de madurez de los 39 presets locales, las cifras de todos los proveedores de búsqueda web, ni las limitaciones detalladas de cada módulo nativo. Se aceptan como hallazgos de NOVA no contradichos por evidencia; deben confirmarse en Fase 0.
- **Entorno Ubuntu (ROG Ally X):** sigue sin verificarse; no disponible en esta sesión.
- **Trabajo en curso en upstream:** durante la sesión, `CherryHQ/cherry-studio` avanzó a `6ecd3a2ba1a902b9c52dda645244d44f7fc49635` (PR #28544, 2026-12-17T18:45:37Z). `CherryHQ/cherry-studio-app` seguía en `55e238f1…`. Esto demuestra que los remotos de seguimiento locales de Desktop estaban obsoletos respecto al remoto real.

---

## 3. Hallazgos confirmados de NOVA

| ID | Hallazgo de NOVA | Comprobación independiente | Estado |
|---|---|---|---|
| C1 | Stack Desktop: Electron 45.2.2, Node `>=26.15.0 <27`, pnpm 12.6.0, React 19.3.1, TS 5.9.3, Drizzle 0.44.5, better-sqlite3 13.0.3, Electron 45.2.2/electron-builder 26.15.6 | Coincide con `package.json`, `.node-version`, `.nvmrc` | ✅ |
| C2 | Stack Mobile: Expo `~58.0.22`, RN 0.88.1, React 19.3.0, TS `~7.0.2`, Node 24.x, pnpm 12.2.1, expo-router 58.0.29, expo-sqlite `~58.0.15`, Drizzle 0.45.2, reanimated 4.7.1, worklets 0.13.0, uniwind 1.6.4, tailwind 4.3.0 | Coincide con `package.json` de Mobile | ✅ |
| C3 | 70 proveedores en `provider-registry/data/providers.json`; 67 con `SystemProviderId` + 3 CLI-only (`claude-code`, `openai-codex`, `grok-cli`) | JSON verificado: 70 entradas; los tres CLI-only usan `external-cli`/oauth y no están entre los 70 mostrados como sistema; `external-cli` solo en `claude-code` | ✅ |
| C4 | 35 paquetes `agent-runtime*`: 2 base + 33 harness (29 adaptadores `*-acp` + 4 propios) + `agent-behavior` | `packages/` contiene 35 paquetes `agent-runtime*`; 30 terminan en `-acp` incluyendo `agent-runtime-acp` base → 29 adaptadores | ✅ |
| C5 | 39 presets locales (37 activos + 2 retirados: `glm-acp-agent`, `poolside`) | Array `LOCAL_AGENT_PRESETS` con 39 bloques; 2 con `retired: true` | ✅ |
| C6 | Migraciones append-only: 62 Desktop y 28 Mobile; 47 esquemas Desktop | `migrations/sqlite-drizzle` Desktop 62 `.sql`; Mobile 28 `.sql` (última `0027_agent_session_trash.sql`); `src/main/data/db/schemas` 47 `.ts` | ✅ |
| C7 | 18 módulos nativos propios en Mobile | 18 directorios en `modules/`: app-update, backup-storage, cloud-signing, crash-reporting, device-location, diagnostics, health-access, image-drop-target, js-sandbox, liquid-material, local-network-access, pdf-text-extractor, relay-socket, remote-discovery, ssh, store-billing, system-integration, voice-input | ✅ |
| C8 | Desktop: 6 skills empaquetadas en `resources/skills/`; 17 nombres públicos en `.agents/skills/public-skills.txt` | Confirmado; el fichero tiene 2 líneas de comentario + 17 nombres | ✅ |
| C9 | No existe implementación de CHATSY HOME, MAGI, llama.cpp ni Command Code GOAT en el código | Búsquedas sin coincidencias funcionales; sólo comentario de `llama.cpp` en `src/main/features/apiGateway/errors.ts:304`; "GOAT" no aparece en código | ✅ (con matiz de alcance en §4) |
| C10 | Qwen local existente solo cubre voz/embedding/OCR, no LLM de chat; `llama.cpp` no integrado | `src/main/ai/localModel/` y catálogo confirman ASR/TTS/embedding/OCR; no hay proveedor/runtime `llamacpp` | ✅ |
| C11 | Licencia del repositorio AGPL-3.0; paquetes `remote-protocol`, `remote-transport`, `provider-registry` MIT | `LICENSE` AGPL-3.0 en ambos repos; `package.json` de los tres paquetes con `"license": "MIT"`; también `ai-core` es MIT y `web-search` MIT | ✅ |
| C12 | Versiones de paquetes compartidos: `remote-protocol` 0.14.1 vs 0.13.0; `remote-transport` 0.3.2 vs 0.3.0; `provider-registry` 0.11.0 vs 0.10.4; `ai-core` 2.6.5 vs 2.6.4; `ai-sdk-provider` 0.1.16 vs 0.1.15; Pi 1.7.0 vs 1.10.0 | Confirmado en `package.json` de Desktop y Mobile | ✅ (consecuencias corregidas en §4) |
| C13 | Autenticación mediante flujos oficiales OAuth/PKCE/device/CLI; sin extracción de tokens ajena observada | Se confirman runtime OAuth/PKCE, `LocalAgentAuthService`, `oauth.check_external_login`, `external-cli`; no se halló lectura de almacenes de credenciales de terceros. Client IDs embebidos existen; su conformidad ToS no se valida aquí | ✅ estático |
| C14 | Tokens/credenciales de proveedores en Desktop en claro en `user_provider` | `userProvider.ts` define `apiKeys` y `authConfig` como columnas `text(mode:'json')`; `ProviderService.ts` las lee/escribe sin `safeStorage`. MCP OAuth, Copilot y la identidad remota sí usan `safeStorage`/0600 | ✅ |
| C15 | Secretos de cliente en renderer (`RENDERER_VITE_AIHUBMIX_SECRET`, `RENDERER_VITE_PPIO_APP_SECRET`) | `src/renderer/services/oauth.ts` los lee de `import.meta.env`; si se configuran en build quedan en el bundle del renderer. No hay valores en el repo | ✅ condicional |
| C16 | `verifyUpdateCodeSignature: false`; feed `https://releases.cherry-ai.com`; `RELEASE_HISTORY_URL` fijo; `X-Edition: global` fijo | Confirmado en `electron-builder.yml:165,250-252`, `AppUpdaterService.ts:81,93`; `dev-app-update.yml` local | ✅ |
| C17 | `performUpdateCheck()` descarga la actualización aunque `autoDownload` esté en `false` | Confirmado: `AppUpdaterService.ts` líneas ~148-180 y ~453-466 llaman `void autoUpdater.downloadUpdate(...)` cuando `isUpdateAvailable && !autoUpdater.autoDownload` | ✅ |
| C18 | CORS del Unified Gateway con `origin: true`; `ProtocolService` hace broadcast por defecto de deep links desconocidos con `TODO(security)` | Confirmado: `src/main/features/apiGateway/app.ts:108-110` (`cors({ origin: true })`); `ProtocolService.ts:224-240` y broadcast a `navigation.protocol_data` | ✅ |
| C19 | URLs/recursos CherryHQ hardcodeados: `legacyBridgeTargets.json` (Cherry Studio 2.2.2), `mobileAppDownload.ts` (`CherryHQ/cherry-studio-app`), `ProviderRegistryUpdaterService.ts` (`raw.githubusercontent.com/CherryHQ/...`, `raw.gitcode.com/CherryHQ/...`) | Confirmado en los tres ficheros | ✅ |
| C20 | App Mobile con identidad Cherry: `com.cherryai.cherrystudio-app` / `com.cherryai.cherrystudio_app`, scheme `cherrystudio`, `updates.url` EAS `80096eaf-...`, `NSAllowsArbitraryLoads: true`, `usesCleartextTraffic: true`, 13 locales, proyecto EAS, HealthKit/app groups | Confirmado en `app.json` y `app.config.ts` | ✅ |
| C21 | Sin descarga genérica de archivos Desktop→Mobile; el estado remoto no se persiste en SQLite; emparejamiento Desktop de una invitación/claim a la vez | Coherente con `remoteAccess` y Mobile `desktopConnections`; no contradicho por el código revisado | ✅ estático |
| C22 | Instalación de Skills: límites Desktop `100 MB`/`20.000` archivos; Mobile `200` archivos / `8 MiB` paquete / `2 MiB` archivo; ejecución de scripts fuera de alcance en Mobile | Límites de `skillArchive.ts` Desktop y `skillPackage.ts` Mobile confirmados; alcance de scripts documentado en `docs/references/agent/agent-skills.md` | ✅ |
| C23 | Agentes built-in Cherry (Assistant/Support/Doctor) con roles protegidos; `agent-behavior` con verifier para goals; subagentes y delegación | Confirmado en `resources/builtin-agents/*/agent.json`, `builtinAgentCapabilities.ts`, `agent-behavior/src/ports/host.ts` (`Verifier`), `AgentDelegationService.ts`, `SubagentCoordinator.ts` Mobile | ✅ |
| C24 | Actualizaciones Mobile por EAS (`ON_LOAD`, fingerprint), actualizador APK nativo, tiendas domésticas; `store-billing` nativo y checkout web Alipay/Stripe forman parte de la oferta de suscripción | Confirmado en `app.json`, `app.config.ts`, `CloudSubscriptionSheetHost.tsx`, `billingChannel.ts`, `modules/store-billing` | ✅ |

## 4. Hallazgos cuestionados o corregidos

| ID | Afirmación de NOVA | Verificación independiente | Conclusión corregida |
|---|---|---|---|
| Q1 | Mobile "no dispone de las últimas capacidades (uploads, formularios declarativos, tareas, etc.)" por usar `remote-protocol` 0.13.0 y `remote-transport` 0.3.0 (NOVA L44, L720, L1195-1196) | El `CHANGELOG.md` de `remote-protocol` muestra que uploads (0.4.0), verificación SHA-256 de origen (0.5.0), `partsMode: paged` (0.6.0), endpoints directos (0.7.0), tareas (0.8.0), selección de modelo (0.10.0), formularios declarativos (0.12.0) y Relay/QR v4 (0.13.0) **ya están en 0.13.0**. **0.14.0** añade avatares de agentes locales y conteo exacto de turnos en la primera página del historial; **0.14.1** es cambio de licencia/documentación. El `CHANGELOG.md` de `remote-transport` muestra que 0.3.1 y 0.3.2 solo actualizan su dependencia de `remote-protocol`; la API `./p2p` ya existe en 0.3.0. | ⚠️ **Desalineación real pero menor.** No faltan uploads/formularios/tareas. Alinear a 0.14.1/0.3.2 es un bump de versión de bajo riesgo y las capacidades nuevas son opcionales/negociadas. El riesgo principal es la **aceptación E2E en dispositivos**, no una incompatibilidad funcional grave. |
| Q2 | Mobile `design-tokens` "sincroniza desde Desktop (`scripts/sync-desktop.ts`)" y hay que "mantener contrato de tokens" (NOVA L990, L1054) | `packages/design-tokens/src/styles/tokens/typography.css` y el comentario de `scripts/sync-desktop.ts` indican que los tokens son **mobile-owned** desde el fork de marca Vercel; el script solo replica el catálogo de iconos y la procedencia en `sync-manifest.json`. Desktop no tiene paquete `design-tokens` en `packages/`. | ❌ **Error.** No existe sincronización de tokens Desktop→Mobile. Solo hay que preservar la sincronización de iconos si se mantiene. |
| Q3 | `relay-client` y `relay-protocol` figuran como paquetes del workspace Desktop (NOVA L712-717, L1049) | No existen en `packages/` de Desktop ni de Mobile; figuran en el catálogo de `pnpm-workspace.yaml` y como dependencias npm (`@cherrystudio/relay-client@0.1.0`, `@cherrystudio/relay-protocol@0.1.0`). Mobile consume `relay-client` como dependencia npm. | ⚠️ **Imprecisión.** Son dependencias npm/catálogo, no paquetes fuente del workspace. |
| Q4 | Ambos forks están "exactamente sincronizados con upstream/main (0/0)" y "limpios" (NOVA L23, L41, L865, tabla inicial "Estado") | `git rev-list --left-right --count HEAD...upstream/main` daba `0 0` en ambos con los refs locales, pero la API de GitHub mostró `CherryHQ/cherry-studio` en `6ecd3a2b` (#28544) mientras el clon local está en `21dd300f` (#28492). El árbol Desktop tiene no rastreados `.commandcode/taste/taste.md` y el propio `CHATSY_STUDIO_MASTER_AUDIT.md`. | ⚠️ **Válido solo contra refs locales obsoletos.** El estado real exige `git fetch`; no debe declararse "0/0" ni "limpio" sin repetir la comprobación. La rama `main` local sí coincide con `HEAD` (`21dd300f`). Mobile sí coincide con el `main` remoto actual (`55e238f`). |
| Q5 | CHATSY HOME requiere contrato y adaptador L en Desktop y Mobile; llama.cpp requiere Fase 6 XL con runtime/proveedor/binarios/modelos (NOVA Fases 3 y 6; T3.2, T6.1-T6.5) | Desktop tiene creación de proveedores personalizados con endpoints propios (`ProviderEditorDrawer`, `customProviderCreation`, `buildOpenAICompatibleConfig`); Mobile tiene el mismo flujo (`ProviderCatalogScreen` "custom provider", `providerApiServiceEndpointRules`) y su README documenta expresamente gateways HTTP sin API key mediante `authConfig.required`. `listOpenAICompatibleModels` consulta `GET {baseUrl}/models`. | ⚠️ **Planteamiento sobredimensionado.** Si CHATSY HOME expone un endpoint OpenAI-compatible respaldado por llama.cpp, la primera integración es **configuración de proveedor personalizado** (coste S), opcionalmente un preset en `provider-registry` (S/M). No se requiere adaptador runtime nuevo y llama.cpp debe permanecer del lado de CHATSY HOME, que no se modifica. |
| Q6 | "Command Code GOAT" no está definido y requiere confirmar qué es/integrarlo (NOVA L1270, D8) | Documentación oficial de Command Code consultada el 2026-12-17: **GOAT es el plan de suscripción de 10 USD/mes de Command Code** con acceso a la Provider API (endpoints OpenAI/Anthropic compatibles) y CLI. El repo ya define el proveedor `commandcode` (`https://api.commandcode.ai/provider/v1`, OpenAI-compatible/Responses/Anthropic, `modelsApiUrl`) y el preset ACP `command-code` (`command-code acp`, login, `COMMAND_CODE_API_KEY`, lectura de skills). OpenCode ya tiene proveedor `opencode` (`https://opencode.ai/zen/go/v1`), adaptador ACP `agent-runtime-opencode-acp` (steer, skills, compact, `x-opencode-session`) y lectura de cuota Go. | ⚠️ **No es una integración pendiente de desarrollo.** Es una tarea de **validación de flujo oficial** (API key/CLI+plan GOAT, modelos, cuota, ToS) y ajustes menores si aparecen huecos. No requiere extracción de tokens ni un adaptador nuevo salvo evidencia en contrario. |
| Q7 | El desfase remoto es "Riesgo Alto / Alta probabilidad" y bloquea casi todo lo demás (R3, Fase 2) | Desfase confirmado, pero funcionalmente menor (Q1). Pairing, Noise, Relay, P2P, sesiones, interacciones, tareas y uploads existen en ambos. La documentación de Mobile reconoce aceptación física pendiente. | ⚠️ **Reclasificar a riesgo Medio.** La tarea crítica es la matriz E2E/dispositivo; el bump de paquetes es mecánico. No debe bloquear CHATSY HOME ni MAGI mientras tanto. |
| Q8 | Los tokens de proveedores están todos en claro (R8/L504/L702) | Cierto para `user_provider.apiKeys` y `authConfig` en Desktop. No es cierto para MCP OAuth (`oauth/storage.ts` con `safeStorage`), Copilot (`safeStorage`) ni identidad remota (`safeStorage`/0600). Mobile usa SecureStore para identidad remota y credenciales de proveedor. | ✅ con matiz: el problema existe pero está acotado a credenciales de proveedores en Desktop; no generalizar. |
| Q9 | Relay oficial depende de "cuenta/suscripción Cherry" (NOVA L808) | `OfficialRelayAccessService.ts` exige sesión Cherry Cloud y responde a `403` con `Cherry-Error-Code: ENTITLEMENT_INACTIVE` → error `entitlement_required`. `officialRelayGrant.ts` de Mobile mapea orígenes oficiales a `cloud.cherryai.com[.cn]`. | ✅ con matiz: es un **entitlement de Cherry Cloud** (puede depender de plan/suscripción), no simplemente iniciar sesión. El Relay autoalojado no requiere cuenta. |
| Q10 | `safeStorage` en Linux sin keyring (`basic_text`) afecta a la identidad remota | `deviceIdentity.ts` y su README contemplan el caso sin keyring (fichero 0600 con fallback); es una debilidad conocida, no una fuga de clave privada en claro si el entorno cumple 0600. | ⚠️ Parcial: riesgo de protección débil en Linux sin keyring; documentar y exigir keyring en despliegues sensibles. |
| Q11 | `@cherrystudio/remote-protocol` "la negociación de versión es independiente del semver" | Correcto (`negotiateProtocol` usa `protocolVersions` numéricos) y las capacidades nuevas son opcionales (`connection.hello`); sin embargo, eso no sustituye pruebas con paquetes empaquetados. | ✅ Confirmado. |
| Q12 | Cifras de módulos/paquetes y arquitectura general | Las cifras verificadas coinciden; las partes no re-verificadas (madurez preset por preset, límites de uploads, sandbox MXC, plugins host) se consideran pendientes de Fase 0, no validadas aquí. | ⚠️ Aceptado parcialmente. |

---

## 5. Errores y omisiones del informe de NOVA

### 5.1 Errores factuales o afirmaciones desactualizadas

| ID | Ubicación en NOVA | Problema | Corrección |
|---|---|---|---|
| E1 | L44, L720, L825, L1195-1196 | Atribuye a `0.13.0` la falta de uploads, formularios declarativos, tareas, etc. | Esos contratos están en versiones ≤0.13.0. Solo faltan avatares de agentes locales y conteo de turnos de 0.14.0; actualizar es de bajo riesgo. |
| E2 | L990, L1054 | Afirma que `design-tokens` de Mobile se sincroniza desde Desktop. | Falso desde el fork de marca Vercel: tokens propiedad de Mobile; solo iconos se sincronizan. |
| E3 | L712-717, L1049 | Presenta `relay-client`/`relay-protocol` como paquetes del workspace Desktop. | Son dependencias npm/catálogo, no paquetes fuente locales. |
| E4 | L23, L41, L865, estado inicial | Declara sincronización 0/0 "verificada" y árbol "limpio". | Válido solo para refs locales; el remoto Desktop ya avanzó. Debe exigirse `fetch` y reportar no rastreados. |
| E5 | Fase 3 / Fase 6 (L1205-1264) | Asume que CHATSY HOME necesita un adaptador nuevo y llama.cpp un runtime nativo XL dentro de Chatsy Studio. | La arquitectura pedida (CHATSY HOME vía llama.cpp + endpoints OpenAI-compatibles, sin modificar CHATSY HOME) permite configuración de proveedor personalizado o, como máximo, un preset de registro. El runtime nativo no es necesario. |
| E6 | L1270, D8 | Trata GOAT como contrato/proyecto indeterminado. | GOAT es un plan comercial de Command Code con Provider API oficial; el repo ya tiene proveedor y preset. Validar, no reinventar. |
| E7 | L1120 (R8) | Sólo menciona secretos en renderer; no incluye secretos embebidos en binarios Mobile en la matriz de riesgos. | `plugins/withCloudSigning.js` y `withDiagnostics.js` embeben secretos en `Info.plist`/strings Android con `tools:keep` siempre en `app.config.ts`. Añadir a R8 con severidad Alta mientras existan servicios Cherry. |
| E8 | L853/R2 | Menciona URLs CherryHQ, pero no el acoplamiento de versión con `REGISTRY_MIN_APP_VERSION`/`ProviderRegistryUpdaterService` al cambiar el esquema de versiones del fork. | Un rebranding/versionado propio debe decidir si conserva semántica de versión compatible con el catálogo remoto o corta la actualización remota del catálogo. |

### 5.2 Omisiones relevantes

| ID | Omisión | Impacto | Evidencia / acción requerida |
|---|---|---|---|
| O1 | **Retirada de la oferta comercial de suscripción de Cherry Studio** | Prioridad 10 sin ninguna tarea, riesgo, gate ni decisión. | Mapear y separar: Desktop `cherryai-subscription`, `CherryCloudService` (`startSubscription`, planes, `defaultModelAdoption`), `SubscriptionSettings` (montado en `ProfileSettings`), `UserAccountPanel`, `UserAccountMenu`, `CherryCloudQuotaNotice`, `ProviderQuotaNotice`, `CherryCloudModelSelector`, `RemoteRelaySettings`/`RemoteConnectionSettings` botones de suscripción, IPC `cherry_cloud.subscription.start`; Mobile `app/subscription`, `CloudSubscriptionSheetHost`, `CloudSubscriptionRoute`, `CloudStoreBillingBridge`, `billingCheckoutAdapter`, `alipayCheckoutController`/`useAlipayCheckout`, `cloudModelOffers`/`CloudModelLock`, `CloudProviderDetail`, `CloudUsageScreen`, `store-billing` (Swift/Kotlin), `withAlipayQueries.js`, `officialRelayGrant`/`relayConnection` entitlement, `withCloudSigning`/`withDiagnostics` secretos, `plugins/withReporting...` si aplica. Ver §6.6. |
| O2 | **Integración mínima de CHATSY HOME como endpoint OpenAI-compatible** | NOVA no considera la reutilización de proveedores personalizados existentes ni que el servidor llama.cpp pertenezca a CHATSY HOME. | §6.1: probar primero configurando un proveedor personalizado en Desktop y Mobile; luego evaluar preset `chatsy-home` en `provider-registry` si se quiere experiencia llave en mano. |
| O3 | **MAGI (Investigador, Razonador, Verificador)** | NOVA no describe los tres roles ni los mecanismos existentes. | §6.2: usar agentes/Skills/subagentes y sesiones remotas; no crear runtime nuevo sin contrato. |
| O4 | **GOAT/OpenCode como validación oficial** | Convierte una validación de proveedor en una tarea de desarrollo difusa. | §6.3: GOAT = plan de Command Code; validar Provider API/API key/CLI y ToS; OpenCode ya soportado; comprobar modelos, cuota y sesión. |
| O5 | **Alternativas de memoria compartida** | NOVA solo propone dominio/almacén nuevo en protocolo remoto. | §6.5: Desktop como anfitrión canónico de sesiones remotas + MCP HTTP de memoria para agentes locales de Mobile; CRDT/protocolo solo si el requisito offline lo exige. |
| O6 | **Riesgos específicos Android/iOS de red** | No se señala que `usesCleartextTraffic: true` y `NSAllowsArbitraryLoads: true` están activos, mientras `relay-socket`/descubrimiento y P2P dependen de permisos nativos concretos. | §6.4 y §6.8: permitir `ws://` en LAN es funcionalmente necesario hoy pero amplía superficie; valorar TLS propio/VPN y política de red. |
| O7 | **Defecto del actualizador con `autoDownload=false`** | Se menciona de pasada en el flujo, pero no como riesgo a corregir; un usuario que desactiva actualización automática recibe descarga igualmente en cada check. | §6.8: corregir antes de distribuir o documentar explícitamente; añadir test. |
| O8 | **Conflicto "conservar todos los proveedores" vs retirar suscripción** | `cherryai` y `cherryai-subscription` están fuera de los 70 del registry; si se retira la oferta comercial hay que decidir si se conservan, se ocultan o se retiran. | §6.6 y §11 (decisión del propietario). |
| O9 | **Coste/complejidad evitable** | El plan incluye macOS/iOS no objetivo, runtime nativo llama.cpp, adaptador nuevo, feed/COS/firma propios y Relay propio antes de necesitarlos. | §6.9: reducir alcance por incrementos; diferir lo no requerido. |
| O10 | **No se define el criterio de "preservación funcional"** | No hay checklist verificable de proveedores/agentes/Skills/MCP que deba pasar antes/después. | §10: añadir matriz de regresión base y criterios de aceptación por incremento. |

## 6. Evaluación de las prioridades del propietario

### 6.1 CHATSY HOME mediante llama.cpp y endpoints compatibles con OpenAI

**Supuesto de trabajo (a confirmar por el propietario, no verificado en estos repos):** CHATSY HOME es un componente/servicio externo que ya gestiona llama.cpp (proceso, modelos GGUF, GPU/CPU, contexto) y expone una API HTTP compatible con OpenAI. **No se modifica CHATSY HOME.**

#### Lo que ya existe y se puede reutilizar

| Capacidad necesaria | Ya existe en Desktop | Ya existe en Mobile |
|---|---|---|
| Proveedor OpenAI-compatible genérico | `buildOpenAICompatibleConfig` (`src/main/ai/provider/config.ts`), extensiones `ProviderExtension` en `aiCore`, proveedores locales `lmstudio`, `ovms`, `litellm`, `gpustack` con `adapterFamily: 'openai-compatible'` | `ai-runtime` con `listOpenAICompatibleModels`, proveedores custom, `adapterFamily: 'openai-compatible'` |
| Alta de proveedor personalizado con URL base y endpoints propios | `ProviderEditorDrawer.tsx`, `customProviderCreation.ts`, `ProviderSettings/ProviderList` | `ProviderCatalogScreen.tsx` (fila "custom provider"), `providerApiServiceEndpointRules.ts`, `ProviderConfiguration` |
| Gateway sin API key (local/LAN) | `authOptional` en proveedores locales; UI de API keys permite lista vacía para proveedores sin auth | Documentado en `src/frontend/features/settings/provider/README.md`: `authConfig.required` permite gateways sin clave y sin clave ficticia |
| Descubrimiento de modelos vía `/models` | Fetchers encadenados en `src/main/ai/provider/listModels.ts`, incluido OpenAI-compatible | `packages/ai-runtime/src/provider/listModels.ts` (`listOpenAICompatibleModels`) |
| Streaming, tool calling, cancelación, razonamiento | AI SDK + `aiCore` + `AiService`; overrides de capacidades y modelos custom (`ProviderRegistryService`, `ModelService`) | Pi runtime + Pi model resolver; overrides de capabilities en modelos custom |
| Validación de URL base | Valida HTTP/HTTPS, rechaza path de endpoint final, query, hash y credenciales embebidas | `getProviderBaseUrlIssue` en `packages/universal/src/utils/url.ts` (permite `http:` y `https:`) |
| Sincronización de configuración de proveedor Desktop→Mobile | `configuration.export.prepare/read` en protocolo remoto | `ProviderConfiguration` / desktop sync (ver §6.3) |

#### Alternativas de arquitectura

| Opción | Descripción | Coste / conflicto upstream | Veredicto |
|---|---|---|---|
| **A. Proveedor personalizado (sin código)** | Configurar en Desktop y Mobile un proveedor custom con base URL de CHATSY HOME, endpoint `openai-chat-completions`, API key opcional, modelos obtenidos de `/models` o creados manualmente con capability overrides. Documentar pasos y validar contra un llama-server real. | **S** · Cero conflictos upstream | ✅ **Recomendada para el primer incremento.** Valida el contrato real de CHATSY HOME sin escribir código. |
| **B. Preset en `provider-registry`** | Añadir `packages/provider-registry/src/providers/chatsy-home.ts` (o `llamacpp`) con `defaultChatEndpoint: 'openai-chat-completions'`, `baseUrl` por defecto local, `authOptional: true`, `modelsApiUrls: { default: '.../v1/models' }`; regenerar catálogo; añadir icono/i18n si se desea. | **S/M** · Genera conflictos en JSON generados y contador de proveedores; se resuelven regenerando en cada sync | ⚠️ **Opcional tras validar A**, sólo si se quiere experiencia "llave en mano" o que aparezca como proveedor de primera clase. |
| **C. Adaptador/runtime nuevo o llama.cpp nativo en Chatsy Studio** | Nuevo paquete `ai-core`, gestor de procesos/binary downloader/modelos GGUF, runtime nativo en Desktop/Mobile. | **XL** · Alto conflicto, firma, tamaño, actualización y mantenimiento | ❌ **Rechazar mientras CHATSY HOME sea dueño de llama.cpp.** Sólo tendría sentido si el propietario pide que Chatsy Studio ejecute el modelo por sí mismo sin CHATSY HOME; incluso entonces, mejor proceso `llama-server` gestionado (servidor OpenAI-compatible) que enlazado nativo. |

#### Implicaciones para el plan de NOVA

- **Eliminar/absorber la Fase 6 XL de NOVA**: no hay que construir runtime/proveedor nativo, catálogo GGUF, descarga de binarios ni gestor de modelos en Chatsy Studio. El modelo, contexto, hilos, GPU y ciclo de vida pertenecen a CHATSY HOME.
- Mantener intacto el subsistema actual `src/main/ai/localModel/` (ASR/TTS/embedding/OCR), que no compite con este caso.
- **Android:** consumir CHATSY HOME/Desktop por LAN/VPN/Tailscale con HTTP(S)+token; no empaquetar llama.cpp en el APK en el primer alcance. Inferencia local en el teléfono sería un proyecto separado (tamaño, térmica, memoria, builds nativos) y no debe asumirse.
- **Verificación de compatibilidad OpenAI (🧪 pendiente):** streaming SSE, tool calling (depende de plantilla/chat template y flags de llama.cpp), `/v1/models`, `usage` y `finish_reason`, cancelación/abort, concurrencia, límites de contexto, razonamiento (`reasoning_content` o campo acordado), multimodal (requiere mmproj; no asumir), autenticación si se expone en red. Las capacidades que `/models` no declare deben configurarse como overrides de modelo o documentarse como limitación.
- **Seguridad de red:** exponer llama.cpp/CHATSY HOME **sólo en loopback** si es posible; si Desktop/Mobile lo consumen en LAN, exigir red confiable/VPN + token de API + TLS o túnel. `usesCleartextTraffic: true` en Android y `NSAllowsArbitraryLoads: true` en iOS permiten HTTP/WS en claro, pero no deben ser la excusa para exponer un servidor sin autenticación.
- **No modificar CHATSY HOME:** cualquier necesidad de modelo/catalogación/endpoint se cubre con configuración/adaptador en Chatsy Studio; si CHATSY HOME no expone algo (p. ej. `/v1/models` o tool calling), se documenta la carencia y se decide si es bloqueante, sin tocar CHATSY HOME.

---

### 6.2 Integración del sistema MAGI: Investigador, Razonador y Verificador

**Estado verificado:** no hay ninguna implementación ni referencia a MAGI en los repos. Los roles indicados por el propietario son un requisito de producto, no una capacidad existente.

#### Capacidades reutilizables confirmadas

| Capacidad | Evidencia |
|---|---|
| Agentes/Asistentes configurables por el usuario | CRUD de agentes (`src/main/ai/agents/*`, `agent_create` en tools, UI de Agents) y asistentes; en Mobile `agentTemplates`, `AgentSessionStore`, herramientas de gestión de agentes |
| Subagentes y delegación | `agent-behavior` expone herramientas `subagent`, `message_subagent`, `stop_subagent`, goals; `AgentDelegationService` y `ChildThreadProjection` en Desktop; `SubagentCoordinator` y contrato de subagentes en Mobile |
| Verificación existente | `agent-behavior/src/ports/host.ts` define el puerto `Verifier` y `goal.ts` verifica antes de completar objetivos. Es un mecanismo de verificación de goals, no un agente "Verificador" genérico de respuestas. |
| Sesiones, aprobaciones y artefactos durables | `AgentSessionRuntimeService`, `AgentSessionMessageService`, `ToolApprovalRegistry`, tasks, `AgentJobsService` (Desktop); `JobRuntime`, `SubagentCoordinator`, sesión durable Pi (Mobile) |
| Skills y MCP | Sistema completo de Skills (Desktop/Mobile) y MCP (stdio/HTTP Desktop; HTTP/OAuth Mobile) |
| Control remoto desde Android | Protocolo remoto Desktop↔Mobile: crear sesiones, enviar mensajes, adjuntar, aprobar/formularios, cancelar, tareas, historial (§6.4) |
| Modelo de inferencia | Cualquier proveedor OpenAI-compatible configurado, incluido CHATSY HOME (§6.1) |
| Agentes built-in | `resources/builtin-agents/{cherry-assistant,cherry-support,cherry-doctor}`; añadir un rol built-in nuevo **no** es sólo datos: requiere tocar `BUILTIN_AGENT_ROLE`, `CAPABILITIES_BY_ROLE`, provisioner y guard rules (código central con riesgo de conflicto) |

#### Alternativas para MAGI

| Opción | Diseño | Ventajas | Inconvenientes | Coste |
|---|---|---|---|---|
| **A. Skill / protocolo de roles en una sesión** | Un Skill (o system prompt) define Investigador → Razonador → Verificador como fases dentro de un mismo agente, con formato de salida y checklist de verificación. | Cero infraestructura; funciona en Desktop y Mobile; fácil de iterar; no toca archivos centrales. | No hay aislamiento real entre roles ni verificación independiente; más susceptible a auto-confirmación; límites de contexto. | **S** |
| **B. Agentes configurables + subagentes/delegación** | Tres agentes (o roles de subagente) con prompts, modelos y herramientas acotadas: Investigador (búsqueda/KB/browser), Razonador (sin efectos externos), Verificador (sólo lectura, salida estructurada). Orquestación con las herramientas de subagente/delegación existentes; Desktop como anfitrión; Mobile controla por acceso remoto. | Reutiliza runtime, sesiones, aprobaciones y modelo; separación real de contexto/permisos; auditable y persistente; sin runtime nuevo. | Hay que definir contrato de handoff/veredicto y quizá un Skill/DTO; los built-in nuevos tocan código (preferir agentes de usuario/definiciones aportadas como preset aditivo); coste de tokens y latencia. | **M** |
| **C. Orquestador como servidor MCP o plugin** | Servidor MCP local (`magi_investigate`, `magi_reason`, `magi_verify`) que invoca modelos OpenAI-compatible y tools; expuesto a agentes de Desktop/Mobile. | Contrato explícito reutilizable por otros clientes; determinista y testeable; puede añadir reglas de verificación. | Nuevo componente a mantener; duplica parte de la orquestación de agentes; permisos y transporte MCP que asegurar. | **M/L** |
| **D. Nuevo runtime/agente de primera clase/protocolo** | Nuevo `AgentType`, driver, esquema DB y dominio de protocolo. | Control total. | Máximo conflicto upstream y mantenimiento; innecesario para tres roles. | **L/XL** |

**Recomendación:** empezar por **A** para validar el comportamiento y el contrato de MAGI; evolucionar a **B** si el propietario exige separación real de roles, permisos, modelos distintos, trazas de evidencia y verificación independiente. Reservar **C** solo si MAGI debe ser consumido por clientes externos o requiere reglas deterministas fuera del agente. Evitar **D** hasta que exista un requisito que las opciones A-C no puedan cumplir.

**Contrato mínimo a acordar con el propietario (gate G2):**
- Entrada/salida de cada rol; formato de evidencia/citas y veredicto (aprobado/rechazado/requiere más investigación), criterios de suficiencia y reintentos máximos.
- Herramientas permitidas por rol y política de aprobación; el Verificador no debe tener efectos secundarios.
- Modelo(s) asignados (p. ej. uno local vía CHATSY HOME o distintos por rol), presupuesto de contexto/tokens y límite de ciclos.
- Persistencia y privacidad de las trazas de investigación/verificación; cancelación y recuperación; comportamiento en Mobile (control remoto vs ejecución local Pi).
- Protección frente a prompt injection en contenido web/archivos: el Verificador debe contrastar con fuentes y herramientas, no confiar ciegamente en el texto del Razonador.

**Riesgos específicos:** la "verificación" por el mismo modelo puede ser teatro; exigir salida estructurada + evidencia de herramientas y, si es posible, un modelo/rol distinto. No presentar MAGI como capacidad existente hasta implementarlo.

---

### 6.3 Command Code GOAT, OpenCode y proveedores remotos

#### Hechos verificados en el repositorio

| Elemento | Evidencia |
|---|---|
| Proveedor `commandcode` | `packages/provider-registry/src/providers/commandcode.ts`: `id: 'commandcode'`, endpoints `openai-chat-completions` (adapter `openai-compatible`), `openai-responses` (`openai`), `anthropic-messages` (`anthropic`), base `https://api.commandcode.ai/provider/v1`, `modelsApiUrls.default: https://api.commandcode.ai/provider/v1/models`; metadatos de API keys/docs/modelos oficiales. |
| Preset local `command-code` | `src/shared/data/presets/localAgents.ts` líneas 357-377: `executable: 'command-code'`, args `['acp']`, `loginArgs: ['login']`, `credentialEnvironment: ['COMMAND_CODE_API_KEY']`, skillCommands CLI namespaced; `acpPresets.ts` implementa `command-code skills list` con parser propio. |
| Proveedor `opencode` | `packages/provider-registry/src/providers/opencode.ts`: `name: 'OpenCode Go'`, base `https://opencode.ai/zen/go/v1`, chat OpenAI-compatible, Responses y Anthropic, `modelsApiUrls`. `buildOpenCodeGoConfig` añade `x-opencode-session` si no viene explícito. |
| Preset/adaptador `opencode` | `packages/agent-runtime-opencode-acp`: `openCodeAcpAdapter` (steer `_session/steering`, compact, skills, cuota Go vía `https://opencode.ai/inference/go/v1/usage` cuando el modelo empieza por `opencode-go/`); preset en `localAgents.ts`; auth CLI `opencode auth login` (`opencode-console`, `opencode-openai`, `opencode-copilot` en tests de `cliAuth`). |
| Proveedores remotos personalizados | Desktop: asistente de proveedor custom con endpoints y API keys; Mobile: `ProviderCatalogScreen` y `ProviderConfiguration`; sincronización por `configuration.export` del protocolo remoto. |

#### Desambiguación oficial (consultada el 2026-12-17)

- **Command Code GOAT:** es el **plan de suscripción de 10 USD/mes** de Command Code (no un producto separado). La documentación oficial indica que desde GOAT en adelante se incluye acceso a la Provider API con endpoints OpenAI y Anthropic compatibles; el plan Go usa extra usage para API. Las API keys se gestionan en la web oficial de Command Code.
- **OpenCode Go:** suscripción oficial de OpenCode (Go/Go Plus/Go Teams) que entrega una API key personal o de service account y funciona con OpenCode y otros agentes validados; el repo ya implementa el proveedor y el consumo de cuota.

#### Evaluación de compatibilidad y trabajo necesario

| Punto | Estado | Acción |
|---|---|---|
| Autenticación oficial | ✅ El repo usa API keys del proveedor y login delegado del CLI (`command-code login`, `opencode auth login`), sin extracción de tokens | Validar con cuenta real que el flujo CLI/API key del plan GOAT/Go funciona; conservar ToS |
| Endpoint y modelos | ✅ URLs oficiales de Provider API/OpenCode Go configuradas | Verificar que los modelos disponibles con el plan aparecen en `/models` y que el catálogo remoto no los pisa; comprobar tool calling/streaming/contexto |
| Skills/cuota | `command-code` lee skills por CLI; `opencode` lee skills y cuota Go | Verificar formatos actuales de salida del CLI (pueden cambiar entre versiones); el preset `command-code` no tiene lector de cuota (`account.methods: []`) — si el propietario quiere cuota, es un añadido pequeño, no un requisito de compatibilidad |
| Términos de servicio | 🧪 No evaluado legalmente | Checklist por proveedor; usar sólo API key propia/CLI oficial; no embeber client IDs de terceros si el plan no lo autoriza; no automatizar compras |
| Proveedores remotos | ✅ Personalizados en Desktop/Mobile; export por protocolo | Probar flujo Desktop→Mobile con un proveedor OpenAI-compatible (CHATSY HOME) y con uno autenticado; documentar limitaciones (p. ej. proveedores locales de Desktop excluidos por diseño en la sincronización) |
| Dependencia de CLI externo | ⚠️ `command-code`/`opencode` son CLIs que el usuario instala | No empaquetar binarios de terceros sin licencia; mantener detección/instalación existente y documentar versiones mínimas |

**Conclusión:** no hace falta "desarrollar Command Code GOAT" ni un adaptador nuevo de OpenCode. El entregable correcto es un **informe de validación oficial** (matriz modelo/endpoint/auth/cuota/ToS) y, como máximo, ajustes menores en el preset/lector de cuota o catálogo. Esto reduce la Fase 7 de NOVA de M/L a S/M de verificación y pruebas, salvo que la validación revele un hueco concreto.

---

### 6.4 Comunicación remota Desktop ↔ Android

#### Hechos verificados

- **Stack existente:** `remote-protocol`, `remote-transport` (Noise XX, JSON-RPC 2.0, framing de uploads), `relay-client`, descubrimiento DNS-SD, pairing QR v2/v3/v4, grants independientes `configuration`/`agent`, tokens y revocación, Relay oficial/autoalojado, P2P WebRTC (negociado por Relay), sesiones de agente remotas, interacciones/formularios, tareas, uploads reanudables con SHA-256 y lectura de contenido por páginas.
- **Versiones:** Desktop `remote-protocol@0.14.1` / `remote-transport@0.3.2`; Mobile `0.13.0` / `0.3.0`. Según changelogs, la diferencia funcional es **avatares de agentes locales + conteo de turnos** (0.14.0); Mobile ya tiene lo demás (ver Q1). `remote-transport` 0.3.2 sólo arrastra la nueva versión de protocolo.
- **Android:**
  - `app.json` declara `usesCleartextTraffic: true`, permisos `INTERNET` (módulos), `ACCESS_NETWORK_STATE`, `CHANGE_WIFI_MULTICAST_STATE` en `modules/remote-discovery/android/src/main/AndroidManifest.xml`; `modules/remote-discovery` es nativo Android/iOS (NsdManager / NetService).
  - `modules/local-network-access` es sólo iOS (permiso de red local/pairing); `modules/relay-socket` es nativo para WSS.
  - `module store-billing` y otros no intervienen en el transporte.
- **Relay y cuentas:** Relay por defecto desactivado; el Relay oficial exige sesión Cherry Cloud y `POST /api/v1/relay/grants` con entitlement (`ENTITLEMENT_INACTIVE` → `relay-entitlement-required`); un Relay autoalojado usa el `origin` configurado y no requiere sesión Cloud. **No se ha verificado que exista un servidor Relay en estos repositorios**; sólo cliente/protocolo y configuración del origin. Desplegar Relay propio implicaría un servicio externo compatible con `relay-protocol` (a confirmar/diseñar aparte).
- **Limitaciones confirmadas por diseño:** el estado remoto no se persiste en SQLite (sólo pares, endpoints configurados, recibos de comandos); no hay descarga genérica de archivos Desktop→Mobile (sólo contenido referenciado por mensajes); una invitación/claim de pairing a la vez; aceptación física de slices remotos pendiente según documentación de Mobile.
- **Seguridad de transporte:** aunque `ws://` en LAN esté permitido en Android, Noise XX cifra y autentica el canal; aun así, exponer HTTP/WS en claro en redes no confiables filtra metadatos/endpoints y amplía superficie. `NSAllowsArbitraryLoads: true` (iOS) y `usesCleartextTraffic: true` (Android) son deuda de configuración de red a revisar.

#### Evaluación y recomendación

1. **Reutilizar el stack existente** sin crear un segundo protocolo. La comunicación Desktop↔Android es viable con lo actual; el trabajo real es de alineación y aceptación.
2. **Alinear versiones en Mobile** a `remote-protocol@0.14.1` y `remote-transport@0.3.2` (cambio de dependencias + build/test). Es bajo riesgo; incluso sin ello, 0.13.0 debería interoperar por negociación de capacidades, pero conviene eliminar deuda.
3. **Matriz E2E obligatoria en dispositivo Android real + Desktop Windows/Linux:**
   - QR v4 por LAN directa (router con aislamiento de clientes desactivado), por VPN/Tailscale y por Relay (autoalojado o, si el propietario lo aprueba, oficial).
   - Pairing con grants independientes (configuration sin agent y viceversa), revocación, rotación/expiración de tokens, recuperación tras cambio de red y suspensión de app.
   - Sesión remota de agente: crear, enviar mensaje, adjuntar archivo (upload reanudable + SHA-256), aprobar/responder formulario, cancelar, reintento idempotente (`commandId`), historial/checkpoint, tareas.
   - P2P: negociación, fallback a Relay, fallo de STUN, redes móviles/Wi-Fi cambiantes.
4. **Estrategia Relay recomendada:** por defecto **directo LAN/VPN/Tailscale**; Relay autoalojado sólo si se requiere acceso fuera de la red privada y el propietario acepta operar un servicio compatible; no depender del Relay oficial de Cherry Cloud si se retira la oferta/suscripción Cherry (y evitar su grant si no hay cuenta). Esto reduce coste operativo inicial y acoplamiento.
5. **TLS/red:** no ampliar `usesCleartextTraffic`/`NSAllowsArbitraryLoads` en nuevas funciones; considerar WSS/TLS incluso en LAN/VPN o documentar que el cifrado lo aporta Noise y que la red es confiable. Revisar permisos Android 13+/16 de descubrimiento local en dispositivo real (no verificable aquí).
6. **No bloquear otras líneas:** CHATSY HOME, MAGI y validación GOAT/OpenCode pueden avanzar en paralelo; la memoria que use sesiones remotas sí depende de este incremento.

### 6.5 Memoria persistente y compartida entre dispositivos

#### Estado verificado

- **Desktop:** memoria por agente en `src/main/ai/mcp/servers/agentMemory.ts` con directorio de datos del agente (`memory/FACT.md`, `JOURNAL.jsonl`), bloqueo de ficheros (`agentMemoryFileLock.ts`), y servidores MCP in-process `agent-memory` y `memory` (`src/main/ai/mcp/servers/memory.ts`). Knowledge Base propia (`src/main/features/knowledge/`) con sqlite-vec + FTS5. Backups WebDAV/S3/AutoBackup existentes.
- **Mobile:** no hay herramientas de memoria persistente de agente; el prompt de sistema advierte explícitamente "Never assume access to ... persistent memory". El almacenamiento es por conversación/DB local, backups (WebDAV/S3/DeepSeek) y sincronización de proveedores; no existe un sustrato compartido Desktop↔Mobile.
- **Conclusión:** NOVA acierta: no hay memoria compartida. Pero su propuesta de crear sin más un dominio nuevo en `remote-protocol` + almacén + cliente + resolución de conflictos (L/XL) puede ser innecesariamente pesada para el primer caso de uso.

#### Alternativas

| Opción | Diseño | Cubre | Coste | Riesgos / notas |
|---|---|---|---|---|
| **A. Desktop como anfitrión canónico** | Las sesiones de agente que Mobile controla ya se ejecutan en Desktop (§6.4). La memoria (`FACT.md`/`JOURNAL.jsonl` y MCP `agent-memory`) vive en Desktop y cualquier sesión remota la comparte. Definir ámbitos por agente/espacio y exponer lectura/escritura en las herramientas existentes. | Caso principal "uso desde Android de agentes de Desktop"; persistencia y memoria compartida entre dispositivos que controlan el mismo agente. | **S** | No cubre agentes locales ejecutados íntegramente en Mobile sin Desktop. Depende de Fase 2 (remota). Requiere política de privacidad/limpieza. |
| **B. Servidor MCP de memoria por Streamable HTTP** | Exponer un servidor MCP de memoria (reutilizando semántica `memory`/`agent-memory`, o uno ligero propio) con autenticación OAuth/token, consumido por Mobile mediante `McpRuntimeService`/`StreamableHTTPTransport` (ya soportado) y por Desktop mediante MCP HTTP. Puede correr en Desktop detrás de TLS/VPN o en un servicio propio. | Agentes locales de Mobile y otros clientes que necesiten la misma memoria; reutiliza el protocolo MCP en vez de inventar RPC nuevo. | **M** | Requiere exponer/auth/TLS (el patrón `LocalAgentMcpBridgeService` actual es loopback con bearer token; no está pensado para LAN). Conflictos de escritura y control de acceso. |
| **C. Dominio nuevo en `remote-protocol`** | Añadir métodos/eventos versionados de memoria al protocolo remoto existente (Noise + grants + JSON-RPC), con cliente Desktop/Mobile y almacén/oplog. | Sincronización fuerte entre dispositivos, offline, control de grants existente. | **L/XL** | Duplica transporte/almacenamiento; requiere cambios en paquete compartido y pruebas de conformidad. Sólo justificable si A+B no bastan y hay requisito offline/consenso explícito. |
| **D. CHATSY HOME como almacén canónico** | Consumir una API de memoria de CHATSY HOME si ya existe. | Centraliza entre dispositivos y clientes. | 🧪 Desconocido | **No se puede asumir ni modificar CHATSY HOME.** Sólo si el contrato real de CHATSY HOME ya ofrece memoria; habría que verificar API, auth y persistencia. |
| **E. Compartir backup/BD por WebDAV/S3** | Replicar el fichero SQLite o backups completos. | Copia de seguridad. | **S** | ❌ No recomendado para memoria viva: conflictos de ficheros, sobreescritura, pérdida de datos y mezcla de perfiles. |

**Recomendación:** v1 con **A** (documentar y probar que las sesiones remotas usan la memoria de Desktop y que sobrevive reinicios); si se exige memoria para agentes 100 % locales en Mobile, añadir **B** con autenticación fuerte. Diseñar antes el modelo de datos: hechos vs journal append-only vs resúmenes; ámbitos (usuario/agente/dispositivo/workspace); retención, borrado, cifrado en reposo y consentimiento; política de conflicto simple (journal append-only con `ts` + `deviceId`, deduplicación por hash; LWW por campo sólo donde sea imprescindible). No compartir SQLite ni inventar CRDT hasta que el requisito offline lo exija. Si en el futuro se elige C, hacerlo como versión nueva y aditiva del protocolo, nunca rompiendo clientes 0.13/0.14.

**Criterios de aceptación v1:** persistencia tras reinicio/actualización; Mobile controla sesión y recupera la memoria; aislamiento por agente/workspace; borrado/limpieza efectivos; sin secretos en memoria; pruebas de conflicto y de indisponibilidad de red.

---

### 6.6 Conservación de funcionalidades y retirada de la oferta comercial de suscripción

#### Inventario a preservar (salvo decisión expresa del propietario)

- **70 proveedores del `provider-registry`** y proveedores personalizados; proveedores sintéticos locales `local-embedding` y `local-voice`; proveedores gestionados de primera parte `cherryai` y `cherryai-subscription` (fuera de los 70; su continuidad es decisión del propietario, ver abajo).
- **39 presets locales** (37 activos + 2 retirados conservados), agentes ACP personalizados, 3 agentes built-in, runtime AI SDK conversacional.
- **Skills:** biblioteca local, marketplace, suscripciones a feeds de Skills (`SkillSubscriptionService`, `AddSubscriptionDialog` — **no confundir** con la suscripción comercial de pago), MCP Skills, importación de sistema y espejo Claude.
- **MCP:** stdio/SSE/StreamableHTTP/in-process, OAuth, puentes locales, MCP Apps, Tasks/Events, Gateway `/v1/mcps`.
- **Resto:** 8 canales IM, Knowledge Base, Browser/Computer Use, Terminal, Automation, Mini Apps, plugins, backup/restore, tareas programadas, acceso remoto, búsqueda web, voz/OCR/embeddings locales, funciones enterprise.

#### Mapa de acoplamiento de la suscripción comercial

| Componente | Ubicación verificada | Comportamiento | Acción propuesta (si se retira la oferta) |
|---|---|---|---|
| Proveedor gestionado de pago `cherryai-subscription` | `src/shared/data/presets/cherryai.ts`, `src/main/ai/provider/cherryCloud.ts`, `config.ts` | Modelos "Cherry Cloud" con entitlement de plan; `ProviderConfig` intercepta y valida modelos autorizados | **Retirar** (dejar de sembrar/registrar) o dejar inactivo sin UI; decidir explícitamente |
| Proveedor gratuito `cherryai` | `cherryai.ts`, `config.ts` (`buildCherryAIConfig`), `cherryaiDefaultModelSeeder.ts` | Modelos gratuitos/gestionados; depende de sesión/secretos Cherry para parte de su uso | Decidir: conservar sólo si se acepta dependencia Cherry; si no, retirar/ocultar y desactivar seed |
| Cuenta y catálogo Cherry Cloud | `src/main/services/cherryCloud/*` (`CherryCloudService.ts`, `contracts.ts`, `portalSignIn.ts`, `defaultModelAdoption.ts`), IPC `src/main/ipc/handlers/cherryCloud.ts`, renderer `src/renderer/services/cherryCloud*`, hooks `useCherryCloud*` | Login accounts-portal, `/v1/models`, planes, suscripción (`subscription_start` abre portal `/account/plans`), default model adoption, AMD | Separar cuenta de compra. Si se retira toda la nube Cherry: eliminar servicio y consumidores; si se conserva cuenta, desactivar sólo `subscription.start`, planes y adopción de modelo por plan |
| UI de suscripción Desktop | `SubscriptionSettings.tsx` (montado por `ProfileSettings.tsx`), `UserAccountPanel.tsx`, `UserAccountMenu.tsx` (punto rojo), `CherryCloudQuotaNotice.tsx`, `ProviderQuotaNotice.tsx`, `CherryCloudQuotaUsage.tsx`, `CherryCloudModelSelector.tsx`, `ProviderSettings/FreeTrialModelTag.tsx`, `tags/Model/SubscriptionTag.tsx`, `RemoteRelaySettings.tsx`, `RemoteConnectionSettings.tsx` | Botones/avisos "Suscribirse", cuotas, planes, bloqueos de modelo, recordatorios, enlaces de Relay oficial | **Ocultar/eliminar** todos los CTA de compra y recordatorios; conservar componentes genéricos de cuota de proveedor si no dependen de Cherry |
| IPC `cherry_cloud.subscription.start` | `cherryCloud.ts` handler, `useCherryCloudPlans`/`cherryCloudSubscription.ts` | Abre el portal de planes de Cherry | Desregistrar ruta/handler o devolver error controlado; no dejar botones huérfanos |
| Default model adoption | `src/main/services/cherryCloud/defaultModelAdoption.ts`, handler `cherry_cloud.default_model.adopt` | Al activarse un plan de pago cambia modelos por defecto del usuario a un modelo Cherry | **Eliminar** al retirar planes; evitar modificar defaults del usuario |
| Relay oficial | Desktop `OfficialRelayAccessService.ts` (`ENTITLEMENT_INACTIVE`); Mobile `officialRelayGrant.ts`/`relayConnection.ts` | El Relay oficial exige sesión/entitlement Cherry Cloud | Retirar dependencia oficial; usar directo/VPN/Relay autoalojado |
| Billing Desktop (web) | `Settings/remote` botones, `startCherryCloudSubscription`, `openCherryCloudAccountPortal` | Abre web externa de planes | Eliminar CTAs y servicios asociados |
| Mobile: rutas y hojas de suscripción | `src/app/subscription.tsx`, `src/app/_layout.tsx` (`CloudSubscriptionSheetHost`), `src/app/onboarding/subscription.tsx` (redirige a onboarding), `src/frontend/appShell/cloud/{CloudSubscriptionRoute,CloudSubscriptionSheetHost,SubscriptionSheet,subscriptionSheetStore}.tsx` | Página de suscripción y host global de checkout | **Eliminar** rutas/registro y host; actualizar navegación/deep links |
| Mobile: checkout y billing | `billingChannel.ts`, `billingCheckoutAdapter.ts`, `storeBillingClient.ts`, `CloudStoreBillingBridge.tsx`, `useAlipayCheckout.ts`, `alipayCheckoutController.ts`, `AlipayCheckoutPanel.tsx`, `alipayReturnTracker.ts`, `CloudAmdReturnBridge.tsx`; `app.json` `withAlipayQueries`; `modules/store-billing` (Swift StoreKit/Android Billing) | Métodos `app_store`, `google_play`, `alipay_web/app`, `stripe_web`; compras/restauración | **Retirar** flujos y plugin; retirar el módulo nativo `store-billing` (reduce tamaño/superficie y dependencias de tiendas). Revisar configuración de IAP/Play/App Store |
| Mobile: bloqueos y presentación de planes | `cloudModelOffers.ts`, `useCloudModelBrowser.ts`, `CloudModelLock.tsx`, `CloudProviderDetail.tsx`, `useReturnedCloudModel.ts`, `useCloudModelActivation.ts`, `cloudModelPreview.ts`, `AccountAvatarMenu.tsx` (suscripción), `CloudUsageScreen.tsx` | Paywalls, catálogo bloqueado, "actualizar plan", estado de uso | Retirar/ocultar; conservar uso/consumo genérico de proveedores |
| Mobile: cuenta/enterprise | `cloud/CloudRuntime.ts`, `CloudSession.ts`, `cloudDevice.ts`, `cloudClientSignature.ts`, `@cherryinternal/accounts-portal`; `enterprise/*` | Sesión Cloud, device signing, **enterprise SSO/PKCE** | Mantener enterprise (funcionalidad distinta); decidir si se conserva cuenta Cloud sin compras. Si se elimina Cloud, retirar sólo su sesión/servicios y no tocar enterprise |
| Secretos embebidos | `plugins/withCloudSigning.js` (`CHERRY_CLOUD_CLIENT_SECRET` → `Info.plist` + strings Android), `plugins/withDiagnostics.js` (`CHERRYAI_CLIENT_SECRET`), `app.config.ts` (ambos plugins siempre), `scripts/releaseLocalBuild.ts` (los exige) | Credenciales cliente en binario, extraíbles | Si se retira la nube Cherry/CherryAI: **eliminar plugins, variables y secretos de build**; rotar/revocar en servidor. Si se conserva diagnóstico, desacoplar reporting de Cherry |
| Diagnóstico/telemetría Cherry | `CherryDiagnosticUploadClient.ts`, `CherryAI`/`Sentry`/analytics | Subida de diagnósticos/telemetría a servicios Cherry | Desactivar o autohospedar; actualizar `PRIVACY.md` y consentimiento |
| Suscripciones a Skills | `SkillSubscriptionService`, `AddSubscriptionDialog`, `skillSubscriptionCatalog` | Feeds RSS/GitHub de Skills | **NO retirar**: no es la oferta comercial de suscripción |

#### Opciones para el propietario

1. **Ocultación mínima con flag** (no recomendada como estado final): ocultar CTAs/planes y bloquear `subscription.start`, manteniendo cuenta, `cherryai-subscription`, billing nativo y secretos. Rápido, pero deja código muerto, paywalls residuales, módulos nativos y riesgo de reactivación accidental; no cumple realmente "eliminar la oferta".
2. **Retirada comercial limpia (recomendada):** eliminar compra/planes/checkout/recordatorios, `cherryai-subscription`, `defaultModelAdoption`, módulo `store-billing`, Alipay/Stripe y, si se decide independencia de Cherry Cloud, también `cherryai`, sesión Cloud y secretos embebidos; conservar enterprise, los 70 proveedores del registry, los 39 presets, agentes, Skills, MCP, remoto (con Relay propio/directo), backup, etc. Requiere aprobación expresa sobre `cherryai`/`cherryai-subscription` porque "conservar todos los proveedores" entra en tensión con "eliminar la oferta comercial".
3. **Compilación dual** (CHATSY sin suscripción + build Cherry con suscripción): máxima complejidad de flags y pruebas; sólo si el propietario necesita producir ambas variantes. No recomendada.

**Recomendación:** fase de ocultación controlada (flag) sólo como transición breve, y ejecutar la opción 2 en el mismo incremento de identidad/actualizaciones, con pruebas de regresión que demuestren que proveedores, agentes, Skills, MCP, backup y remoto siguen operativos. No tocar nombres de "Suscripciones" de Skills/Marketplace.

---

### 6.7 Estrategia de sincronización con upstream que minimice conflictos

La propuesta de NOVA (Sección 9.3) es correcta en lo esencial (`main` espejo, `chatsy-development` integración, feature branches, merge no rebase, migraciones append-only, cambios aislados). Ajustes recomendados:

| Tema | Propuesta NOVA | Ajuste de esta revisión |
|---|---|---|
| Cadencia | "Programar o ejecutar manualmente" | Upstream Desktop fusiona varias veces al día (#28492→#28544 en horas). Programar **fetch + merge de prueba diario o cada 2-3 días** en CI y sincronizar como mínimo semanalmente; nunca dejar deriva larga. |
| Patches | `patches/chatsy/*.patch` como mecanismo preferente para tocar upstream | **Evitarlos como mecanismo principal**: los parches de archivos centrales se pudren y ocultan cambios. Preferir extension points, archivos nuevos o cambios directos mínimos con test. Si un parche es inevitable (p. ej. dependencia parcheada), mantenerlo pequeño, con test que detecte fallo de aplicación. |
| Archivos generados | Menciona regenerar migraciones | Extender la regla a **catálogos generados** (`providers.json`, `models.json`, `provider-models.json`, `preferenceSchemas.ts`, `bootConfigSchemas.ts`): en conflicto, tomar upstream y **regenerar** con los scripts; nunca resolver JSON generado a mano. Igual con `pnpm-lock.yaml`: tomar upstream y reinstalar. |
| Paquetes compartidos / npm | Publicar prereleases npm propias y actualizar Mobile | ⚠️ El scope npm `@cherrystudio/*` pertenece a CherryHQ; **no asumir que el fork puede publicar ahí**. Para probar cambios compartidos usar paquetes locales (`pnpm pack`/`file:`/overrides) o un scope propio (`@chatsy/*`) si el propietario lo aprueba; idealmente no modificar paquetes compartidos salvo necesidad y enviar el cambio upstream. |
| Versionado del fork | No lo relaciona con el catálogo remoto | Definir esquema de versión CHATSY (semver monotónico para actualizador). `ProviderRegistryUpdaterService` valida compatibilidad con `REGISTRY_MIN_APP_VERSION`/manifiesto; si el versionado o appId cambian, decidir si se mantiene compatibilidad semántica con el catálogo remoto de modelos o se desactiva/adapta la actualización remota. |
| `git rerere` | Activarlo en ambos clones | Útil localmente, pero `.git/rr-cache` no se comparte por defecto; no es garantía de equipo. Combinar con sync frecuente y CI de merge de prueba. |
| CI de sync | Workflow que haga fetch, merge en rama temporal, checks y PR | Bien. Añadir `git merge-tree`/worktree temporal, ejecutar checks afectados por matriz de cambios (no todo el suite si es costoso), abrir PR con conflictos o informe, y proteger `main`/`chatsy-development` contra push directo. En tags de release congelar. |
| Documentación | Docs CHATSY en `docs/chatsy/` | De acuerdo; no mezclar gobernanza upstream. Mantener `CHATSY_CHANGES.md` con cada archivo upstream tocado, motivo y test. |
| Marca/build | Perfil de build CHATSY separado | De acuerdo, pero evitar duplicar workflows enteros si basta parametrizar/overlay de builder; `electron-builder.yml`, `app.json`, `app.config.ts` y workflows son zonas de conflicto: cambios mínimos y documentados. |
| Protección funcional | Preferir upstream y no perder funciones | Añadir matriz de regresión base (§10) y prohibir borrar presets retirados, proveedores o features al resolver conflictos; los conflictos dudosos se resuelven conservando upstream y abriendo tarea de re-aplicación. |

Checklist operativo de cada sincronización: `git status` limpio → fetch upstream+origin → actualizar `main` ff-only → fusionar `main` en `chatsy-development` (merge commit) → regenerar generados/lockfile → resolver conflictos según reglas → typecheck/lint/tests afectados + build smoke → probar migraciones sobre copia de BD poblada → tag `sync/upstream-AAAA-MM-DD` → PR/registro. Nunca force-push ni rebase sobre ramas compartidas.

---

### 6.8 Seguridad, privacidad, autenticación, licencias y actualizaciones

| ID | Hallazgo verificado | Severidad | Recomendación priorizada |
|---|---|---|---|
| S1 | Credenciales de proveedor en Desktop (`user_provider.apiKeys`, `authConfig`) en texto claro en SQLite (`ProviderService.ts`, `userProvider.ts`) | **Alta** (secreto local) | Planificar migración a `safeStorage`/keyring con migración aditiva y backup; verificar impacto en export/import de proveedores y en Linux sin keyring. Puede proponerse upstream. Mientras tanto, documentar riesgo y restringir backups. |
| S2 | Secretos `CHERRY_CLOUD_CLIENT_SECRET`/`CHERRYAI_CLIENT_SECRET` embebidos en `Info.plist` y strings Android con `tools:keep` (`withCloudSigning.js`, `withDiagnostics.js`, `app.config.ts`) | **Alta** mientras existan servicios Cherry | Tratarlos como secretos comprometibles: no son almacenes seguros. Si se retira la nube/suscripción, eliminar plugins y secretos de build y rotarlos. Si se conservan, asumir extracción y diseñar el backend para clientes públicos (PKCE, no secretos confidenciales). |
| S3 | Secretos de cliente en renderer vía `RENDERER_VITE_AIHUBMIX_SECRET` / `RENDERER_VITE_PPIO_APP_SECRET` | **Media/Alta** (según build) | Mover intercambio a main process o flujo PKCE sin secreto; comprobar secretos reales en builds de release; rotar si estuvieron expuestos. |
| S4 | Updater Windows con `verifyUpdateCodeSignature: false`; `PortableUpdater`/puente legacy atados a publisher Cherry | **Alta** | Activar verificación de firma con certificado propio y publicador propio; probar actualización y rollback; no heredar publisher Cherry. Validar HTTPS del feed y hashes de manifiestos. |
| S5 | `AppUpdaterService` descarga actualizaciones aunque `auto_update.enabled` sea `false` | **Media** | Corregir la lógica (no descargar si el usuario desactivó auto-descarga; sólo comprobar/notificar) y añadir test; o al menos documentarlo si se decide conservar comportamiento upstream. |
| S6 | CORS `origin: true` en Unified Gateway (`app.ts:108-110`) | **Alta** si se expone en red | Allowlist de orígenes/configuración, autenticación por API key/token, bind loopback por defecto; no confiar sólo en CORS. Revisar endpoints MCP/Gateway. |
| S7 | Deep links: `ProtocolService` hace broadcast por defecto de URLs no manejadas (`TODO(security)` líneas 224-240) | **Media/Alta** | Allowlist explícita de hosts/protocolos; rechazar o manejar localmente deep links desconocidos; nunca reenviar query params sensibles a todos los renderers. Revisar callbacks OAuth/private/cherry-cloud. |
| S8 | Android `usesCleartextTraffic: true`; iOS `NSAllowsArbitraryLoads: true` | **Media** | Restringir a necesidades reales (LAN/localhost) con network security config/ATS exceptions; usar TLS/WSS o VPN; el cifrado Noise de remoto no cubre otras conexiones HTTP de la app. |
| S9 | Acceso remoto: Relay oficial ligado a entitlement Cherry Cloud; CORS/rutas; identidad `safeStorage` con fallback Linux sin keyring | **Media** | Mantener Noise XX, grants independientes y allowlist `/v1/remote/connect`; revisar que restore/backup no restaure grants sin revalidar; default desactivado; documentar limitación Linux. |
| S10 | Sandbox de ejecución y host de plugins: NOVA reporta `PluginHostService` no cableado y limitaciones MXC por plataforma | **Media-Alta** (no re-verificado aquí) | Verificar en Fase 0/endurecimiento; no habilitar plugins de servidor de terceros sin aislamiento; mantener aprobaciones fail-closed y no presentar QuickJS como sandbox OS. |
| S11 | Telemetría/Sentry/analytics y subida de diagnósticos a servicios Cherry (`CherryDiagnosticUploadClient`, secretos CherryAI) | **Media** (privacidad) | Al retirar la nube Cherry, desactivar o autohospedar Sentry/analytics/diagnósticos; actualizar consentimiento y `PRIVACY.md`; evitar envíos por defecto a CherryHQ. |
| S12 | Licencia AGPL-3.0 del repo y paquetes MIT | **Alta** (cumplimiento) | Mantener avisos de copyright/licencia; ofrecer código fuente correspondiente a usuarios que interactúen por red (AGPL §13) para builds CHATSY modificadas; publicar avisos de paquetes MIT; revisar política de marcas Cherry Studio/CherryAI antes de distribuir; no asumir que retirar la suscripción altera obligaciones AGPL. |
| S13 | Actualizaciones: feed/history CherryHQ; Mobile EAS `updates.url` del proyecto Cherry, bundle IDs/schemes Cherry, feeds APK CherryHQ, workflows atados a infra Cherry; `runtimeVersion` por fingerprint; tiendas domésticas y firma propias | **Alta** | Aislar feed/URLs/firma propios; decidir si se mantiene el catálogo de modelos upstream; coordinar cambios nativos con OTA; no reutilizar URLs de descarga Cherry para artefactos CHATSY; versionar y firmar con claves propias. |
| S14 | Backups/exportaciones y sincronización de proveedores pueden contener credenciales | **Media** | Verificar cifrado/protección de backups (no asumido aquí) y avisar al usuario; evitar exportar credenciales salvo consentimiento explícito; relevante al compartir configuración por protocolo remoto. |
| S15 | Auth oficial: OAuth PKCE/device/CLI; sin extracción de tokens observada | ✅ Base correcta | Mantener flujos oficiales para GOAT/OpenCode/proveedores; nunca añadir scraping ni reutilización de tokens ajenos; validar ToS por proveedor. |

**Privacidad de memoria/MAGI:** definir retención y borrado, consentimiento para compartir entre dispositivos y cifrado en reposo; las trazas de Investigador/Verificador pueden contener datos sensibles y deben quedar locales/controladas por el usuario.

---

### 6.9 Oportunidades para reducir coste, complejidad y mantenimiento

| Oportunidad | Enfoque de NOVA | Alternativa simplificada | Ahorro / impacto | Condición |
|---|---|---|---|---|
| Plataformas | Mantiene macOS/iOS como soportados aunque "no objetivo" en Fase 1/8 (firma, notarización, EAS iOS, fastlane) | **Windows + Linux (Desktop) + Android (Mobile) primero**; diferir macOS/iOS y sus certificados/builds | Reduce matriz CI, firmas, notarización, pruebas y tiempo de release; también reduce plataformas sin verificación ARM64 | Aprobación del propietario de que no son objetivo iniciales |
| llama.cpp / Qwen local | Fase 6 XL: runtime/proveedor/binarios/modelos/UI multiplataforma | CHATSY HOME dueño de llama.cpp; Chatsy Studio sólo cliente OpenAI-compatible (+ preset opcional) | Elimina binarios, descargas, proceso, GPU, tamaño de instalación y mantenimiento nativo | CHATSY HOME expone endpoint OpenAI-compatible verificable |
| CHATSY HOME adapter | Fase 3 L con adaptadores Desktop/Mobile | Configuración de proveedor personalizado (coste S); preset registry opcional (S/M) | Menos código nuevo, menos conflictos upstream | Endpoint real validado |
| MAGI | Fase 4 L | Skill/agentes configurables + subagentes/sesiones remotas (S/M) | Sin runtime ni esquema nuevo | Contrato de roles aprobado |
| Memoria compartida | Dominio nuevo + almacén + sincronización L/XL | Desktop canónico vía sesiones remotas + MCP HTTP para Mobile-local (S/M v1) | Evita CRDT/protocolo/DB sync prematuros | Se acepta que v1 no cubra offline completo entre dispositivos |
| Relay | Decidir Relay oficial/autoalojado y desplegar | Directo LAN/VPN/Tailscale por defecto; Relay propio sólo si es necesario | Sin servicio público que operar/mantener al inicio | Requisito de acceso fuera de red privada |
| Feed/updater | Pipeline release/COS/firma de Cherry o propio completo | Feed propio mínimo en GitHub Releases/hosting estático con manifiestos que ya genera electron-builder; ajustar URLs/firma; no reconstruir COS ni scripts Cherry | Menos infraestructura y secretos | electron-updater generic provider + tests de actualización |
| Mobile updates/distribución | EAS + APK + tiendas domésticas | APK directo con `apkRelease` propio/EAS mínimo; tiendas domésticas sólo si se aprueban; evaluar build local frente a EAS | Menos cuentas/variables/tiempos de build; sin IAP de suscripción | Política de distribución y firma |
| Retirada suscripción | No considerada | Elimina `store-billing` (Swift/Kotlin), Alipay/Stripe, UI/paywalls, secretos embebidos y lógica de entitlement | Menos código nativo/JS, menor APK, menos superficie de ataque y cumplimiento de tiendas | Decisión sobre `cherryai`/cuenta Cherry/Relay oficial |
| Gobierno | 10 fases, ~50 tareas, 9 gates | 6-7 incrementos y 5 gates con criterios verificables | Menos coordinación y paradas; entregas más tempranas | Aprobación del plan corregido |
| Paquetes compartidos | Publicar prereleases npm propias | Evitar tocar paquetes compartidos; si hace falta, workspace local/scope propio; upstream-first | Evita depender de un scope npm ajeno y reduces publicaciones | Verificar acceso/publicación npm del propietario |
| ARM64 | Incluye x64+arm64 en Windows/Linux | x64 primero; arm64 cuando haya hardware/CI y huecos resueltos (`system-speech` win-arm64, `anydoc`, Docker/QEMU) | Menos builds y fallos de plataforma | Objetivos reales de hardware del propietario |
| Telemetría | Configurar DSN propios o desactivar | Desactivar/autohospedar por defecto | Privacidad y menos dependencias | Aceptación de pérdida de telemetría |
| Regresión/CI | "Línea base + pruebas amplias" sin matriz concreta | Matriz de preservación por áreas críticas + checks afectados; no correr suite completa en cada sync | Ahorro de tiempo de CI | Cobertura mínima acordada |

---

## 7. Alternativas arquitectónicas (visión consolidada)

| Dominio | Enfoque NOVA | Alternativa recomendada | Descartado / por qué |
|---|---|---|---|
| **CHATSY HOME / llama.cpp** | Fase 3 adaptador L + Fase 6 runtime nativo XL | CHATSY HOME externo gestiona llama.cpp; Chatsy Studio configura proveedor OpenAI-compatible (custom o preset aditivo); validación real de streaming/tools/modelos | Runtime nativo/binarios GGUF en Chatsy Studio: coste, firma, tamaño y conflicto upstream injustificados |
| **MAGI** | Fase 4 adaptador/orquestación L sin alcance definido | Roles como Skill/agentes configurables + subagentes/delegación; Desktop anfitrión, Mobile controla por remoto | Nuevo `AgentType`/protocolo/DB: innecesario para tres roles |
| **Memoria** | Fase 5 dominio protocolo + almacén + sync L/XL | v1: memoria de Desktop compartida por sesiones remotas; v2: servidor MCP HTTP con auth para Mobile-local | CRDT/DB compartida: complejidad y riesgos de pérdida; sólo si el requisito offline lo exige |
| **Comunicación Desktop↔Android** | Alinear versiones y E2E; Relay oficial/autoalojado | Stack remoto actual; bump 0.14.1/0.3.2; E2E Android; directo LAN/VPN; Relay propio sólo si hace falta | Segundo protocolo o Relay oficial como dependencia obligatoria |
| **Command Code GOAT / OpenCode** | Fase 7 M/L "integrar" | Validación oficial de proveedor/preset existentes; API key/CLI; ToS; ajustes menores de cuota/modelos | Nuevo adaptador sin evidencia de hueco |
| **Suscripción Cherry** | Omitida | Retirada limpia por capas: desactivar compra/planes/CTA y billing; eliminar `store-billing`/Alipay/secretos; decidir `cherryai`/cuenta/Relay oficial | Ocultación parcial permanente deja deuda, paywalls y secretos |
| **Identidad/updates** | Perfil CHATSY completo, firma, feed propio, rehacer build/release | Aislar appId/productName/scheme/feed/firma/URLs con cambios mínimos; feed GitHub Releases; Windows/Linux/Android; diferir macOS/iOS | Pipeline COS/CherryHQ reutilizado (fuga a marca Cherry) o multi-build dual |
| **Upstream sync** | Ramas + patches + rerere + CI | `main` espejo, sync frecuente, archivos nuevos/extension points, regenerar generados, CI merge-test; sin parches de archivos centrales como norma | Rebase/reescritura de ramas compartidas; resolver generados a mano |
| **Seguridad** | Revisión dedicada Fase 9 | Corregir antes de distribuir los bloqueantes (firma, autoDownload, CORS/deep links, secretos, retirada de nube) y mantener hardening continuo | Diferir todo a Fase 9 después de publicar |

## 8. Riesgos críticos

| ID | Riesgo | Severidad | Probabilidad | Evidencia / causa | Mitigación recomendada | Incremento |
|---|---|---|---|---|---|---|
| R1 | **Retirada incompleta de la suscripción**: quedan paywalls, CTAs, cobros, billing nativo, secretos o modelos muertos; o se rompe una funcionalidad no relacionada | **Alta** | Media | Múltiples consumidores Desktop/Mobile; nombres "Subscription" también en Skills; `store-billing` nativo; secretos embebidos | Mapa de §6.6, feature flag transitorio, retirada por capas, pruebas de regresión y búsqueda de referencias residuales antes de cerrar I1 | I1 |
| R2 | **Integridad/UX de actualizaciones**: `verifyUpdateCodeSignature: false`, descarga ignorando preferencia, feed/history CherryHQ, firma/publisher Cherry | **Alta** | Alta | `electron-builder.yml:165`; `AppUpdaterService.ts`; `RELEASE_HISTORY_URL`; Mobile EAS/APK Cherry | Firma propia verificada, feed propio HTTPS, corregir `autoDownload`, E2E de actualización y rollback en staging antes de publicar | I1/I6 |
| R3 | **Exposición de secretos**: tokens de proveedor en claro en SQLite; secretos embebidos en APK/IPA; secretos VITE en renderer | **Alta** | Alta | S1, S2, S3 | Eliminar secretos Cherry con la nube; migrar credenciales de proveedor a `safeStorage`/keyring; rotar secretos; revisar logs/backups; no tratar secretos de cliente como confidenciales | I1/I6 |
| R4 | **Superficie local/remota**: CORS `origin:true`, broadcast de deep links, `usesCleartextTraffic`/`NSAllowsArbitraryLoads`, Gateway/Relay expuestos | **Alta** | Media | S6-S9 | Allowlist CORS y deep links, auth en Gateway, bind loopback por defecto, TLS/VPN/WSS, revisión de seguridad y pruebas negativas | I1/I6 |
| R5 | **Cumplimiento AGPL/marcas/tiendas**: distribución modificada sin oferta de fuente; uso de marca Cherry; requisitos Apple/Google al retirar IAP o cambiar firma | **Alta** | Media | Licencia AGPL-3.0; marca/iconos/bundle IDs Cherry; `store-billing` | Publicar fuente/avisos y política AGPL; revisión legal de marcas; revisar políticas de tiendas antes de quitar IAP; conservar licencias MIT | G1/I6 |
| R6 | **Deriva con upstream y conflictos**: cambios en archivos centrales, generados y lockfiles; upstream muy activo; versionado chocando con catálogo remoto | **Alta** | Alta | Upstream Desktop avanzó durante la sesión; 62/28 migraciones; catálogos generados | Sync frecuente CI (`upstream-sync`), archivos nuevos/extension points, regenerar generados, sin parches como norma, protección de ramas, matriz de regresión | I0 continuo |
| R7 | **Supuestos de CHATSY HOME no verificados**: endpoint no es exactamente OpenAI-compatible, faltan tools/streaming/modelos, auth/TLS no definidos, o CHATSY HOME no cubre un caso requerido | **Alta** | Media | No hay código de CHATSY HOME en estos repos; supuesto del propietario | Gate G3: probar contra instancia real en entorno de pruebas con proveedor custom; documentar matriz de capacidades; no construir runtime cliente hasta validar; no modificar CHATSY HOME | I3 |
| R8 | **Comunicación remota no aceptada en dispositivo**: fallos de descubrimiento LAN, permisos Android, P2P/STUN, Relay, reconexión, suspensión | **Medio-Alta** | Alta (pendiente) | Documentación reconoce aceptación pendiente; sólo pruebas estáticas | Bump de paquetes + E2E físico Android/Desktop; fallback a Relay/directo; corregir sólo con evidencia; considerar Relay propio si se requiere WAN | I2 |
| R9 | **Memoria compartida**: conflictos, pérdida silenciosa, privacidad, dependencia de Desktop, sincronización offline incompleta | **Medio-Alta** | Media | Sin memoria compartida hoy; Mobile sin memoria persistente | Empezar por Desktop canónico y casos acotados; definir contrato de datos/privacidad; si se requiere offline, diseñar oplog/versionado con pruebas de conflicto | I4 |
| R10 | **Pérdida de funcionalidades al rebrandear/retirar**: proveedores, presets retirados, Skills, MCP, backup, canales | **Alta** | Media | Superficie amplia (70 proveedores, 39 presets, MCP/Skills, remote, plugins) | Matriz de preservación base y pruebas por área; no borrar código no relacionado; revisión de diff y checklist del propietario | I0-I6 |
| R11 | **Builds/firma nativos**: Windows/Linux Docker/QEMU, arm64 huecos, firma Windows USB, EAS/Mobile Android, tiendas domésticas | **Medio-Alta** | Alta | `native/terminal-scope`, `better-sqlite3` Linux, `system-speech` win-arm64, 18 módulos Mobile, EAS | Limitar a Windows/Linux x64 + Android primero; validar en entorno Ubuntu/Windows real; cachear toolchains; diferir arm64/tiendas/macOS/iOS hasta necesidad | I0/I6 |
| R12 | **MAGI no verifica de verdad**: rol Verificador teatral, prompt injection, costes, deriva de contexto | **Media** | Media | No existe implementación; `Verifier` actual es de goals, no de respuestas | Contrato de verificación con evidencia, salida estructurada, permisos acotados, modelo distinto si es posible, pruebas adversarias | I3 |
| R13 | **GOAT/OpenCode**: cambios de CLI/API, condiciones de servicio, cuota o modelos no disponibles en el plan | **Media** | Media | Dependencia de CLIs/planes de terceros; ToS no evaluados | Validación oficial con cuentas reales, checklist ToS, versiones mínimas documentadas, no extracción de tokens, detector de errores de cuota | I5 |
| R14 | **Sandbox/plugins/telemetría residual**: sandbox no universal, `PluginHostService` sin cablear, diagnósticos a Cherry | **Media** | Media | Hallazgos NOVA no contradichos | Verificar en endurecimiento; no habilitar plugins de servidor no confiables; desactivar/autohospedar telemetría; pruebas de aislamiento | I6 |

---

## 9. Recomendaciones priorizadas

### P0 — Antes de implementar o distribuir (decisiones y no-regret)

| # | Recomendación | Motivo | Coste | Dependencia |
|---|---|---|---|---|
| P0.1 | Aprobar las decisiones del §11 (especialmente CHATSY HOME, alcance de retirada de suscripción, marca/feed/firma y plataformas) | Sin contratos/decisiones se corre el riesgo de construir de más o romper cumplimiento | S | Propietario |
| P0.2 | `git fetch` en ambos repos, comprobar deriva real, proteger `main`/`chatsy-development`, activar `upstream-sync` en CI y ejecutar línea base de checks/tests | Upstream ya avanzó durante la auditoría; se necesita red de seguridad antes de tocar código | M | G0 |
| P0.3 | Validar CHATSY HOME contra un proveedor personalizado OpenAI-compatible en Desktop y Mobile (sin código), documentando streaming, tools, `/models`, auth, cancelación y límites | Reduce la mayor incertidumbre arquitectónica (R7) con coste casi nulo | S | Acceso a CHATSY HOME de pruebas |
| P0.4 | Definir política de seguridad mínima de release: firma de actualización propio, feed propio, arreglo de `autoDownload`, allowlist CORS/deep links, eliminación/rotación de secretos Cherry | Evita publicar un build con vectores conocidos; imprescindible antes de distribuir | M | Decisiones D3/D5 |
| P0.5 | Crear matriz de preservación funcional (proveedores, presets, agentes, Skills, MCP, remoto, backup, canales) y checks automatizados asociados | Garantiza el requisito de no perder funcionalidades durante rebrand/retiro | M | P0.2 |

### P1 — Primer ciclo de implementación

| # | Recomendación | Motivo | Complejidad | Dependencia |
|---|---|---|---|---|
| P1.1 | Identidad/actualizaciones mínimas + **retirada comercial de suscripción** por capas (incluye `store-billing`, checkout, secretos embebidos, `cherryai*` según decisión) | Elimina deuda y riesgos R1/R2/R3; reduce complejidad nativa | L | P0.1-P0.4, G1 |
| P1.2 | Alinear Mobile a `remote-protocol@0.14.1`/`remote-transport@0.3.2` (bump menor) y ejecutar matriz E2E Android↔Desktop | Desbloquea comunicación fiable; es un bump pequeño con pruebas como trabajo real | L | P0.2, G2 |
| P1.3 | Integrar CHATSY HOME como proveedor OpenAI-compatible (custom provider documentado; preset `chatsy-home` opcional) y validar tool calling/streaming/cancelación | Cubre prioridad 3 sin crear runtime ni adaptador nuevo | S/M | P0.3, G3 |
| P1.4 | Implementar MAGI v1 como Skill/agentes configurables con subagentes o delegación; Desktop como anfitrión y Mobile por acceso remoto | Prioridad 4 con mínimo código nuevo; evaluar salida estructurada del Verificador | S/M | P0.1, P1.2/P1.3, G3 |
| P1.5 | Memoria persistente v1: Desktop canónico vía sesiones remotas; añadir servidor MCP HTTP autenticado sólo si se requiere para agentes locales de Mobile | Cubre prioridad 8 sin CRDT/protocolo nuevo | S/M | P1.2, P1.4, G4 |
| P1.6 | Validar Command Code GOAT y OpenCode con flujos oficiales/API keys/CLI y ToS; probar export/import de proveedores remotos; ajustar preset sólo si hay huecos | Prioridad 5; evita desarrollo innecesario | S/M | P0.1, G5 |

### P2 — Release, endurecimiento y mejoras diferidas

| # | Recomendación | Motivo | Complejidad | Dependencia |
|---|---|---|---|---|
| P2.1 | Empaquetado y release Windows/Linux Desktop + Android Mobile con feed/firma propios, E2E de instalación/actualización/rollback, SBOM y oferta AGPL | Entregable utilizable sin depender de infraestructura Cherry; diferir macOS/iOS | L | P1.1-P1.3, G6 |
| P2.2 | Endurecimiento final: migrar credenciales de proveedor a `safeStorage`, revisar sandbox/plugin host, telemetría/privacidad, dependencias, regresión amplia | Reduce riesgos residuales R3/R4/R14 antes de aceptación | L | P2.1 |
| P2.3 | Opcionales tras validación: Relay autoalojado si se necesita WAN; MCP HTTP de memoria para Mobile-local; arm64/macOS/iOS/tiendas domésticas; UI de gestión CHATSY HOME (sólo si su API lo permite) | Mantener el alcance inicial pequeño; invertir según necesidad real | S-XL | Aprobación específica |

---

## 10. Plan de implementación corregido

**Reglas:** ningún incremento estructural comienza sin aprobación; preservar funcionalidades existentes; no modificar CHATSY HOME; cada incremento cierra con entregables, pruebas ejecutadas y documentación de cambios. Los incrementos sustituyen/comprimen las fases de NOVA.

| Incremento | Equivalencia NOVA | Objetivo y alcance | Entregables | Criterios de aceptación | Dependencias | Complejidad |
|---|---|---|---|---|---|---|
| **I0 — Gobierno, línea base y contratos** | Fase 0 + gates de decisión | Fetch/verificación de deriva; proteger ramas; `upstream-sync` CI; línea base de checks/tests; validar entorno Ubuntu/Windows; matriz de preservación; aprobar §11 y validar supuesto CHATSY HOME (P0.3) | Informe de línea base y deriva; CI de sync; matriz de regresión; decisiones aprobadas; informe de validación de endpoint CHATSY HOME | Repos sincronizados con fetch real; tests base documentados; sync en seco sin conflictos; supuesto CHATSY HOME confirmado o corregido; sin cambios funcionales | Aprobación G0 | S/M |
| **I1 — Identidad, actualizaciones y retirada de suscripción** | Fase 1 + prioridad 10 omitida | Perfil build CHATSY (appId/productName/scheme/GUID/iconos); feed/firma propios Desktop; corregir `autoDownload` y `verifyUpdateCodeSignature`; Mobile: `updates.url`/bundle IDs/scheme/firma/feed APK propios; **retirar oferta comercial**: UI/planes/CTA/checkout, `store-billing`, Alipay/Stripe, `cherryai-subscription`, `defaultModelAdoption`, secretos embebidos; decidir `cherryai`/cuenta Cloud/Relay oficial; desactivar/autohospedar telemetría Cherry | Builds staging Windows/Linux/Android; manifiestos/feed de prueba; diff de retirada documentado; prueba de actualización; inventario de funciones preservadas | Ningún artefacto consulta feed/secretos/billing Cherry; actualización desde feed propio verificada; deep links y firma funcionan; proveedores/agentes/Skills/MCP/remoto/backup sin regresión; enterprise conservado; AGPL/avisos revisados | I0, G1 | L |
| **I2 — Comunicación remota Desktop↔Android** | Fase 2 (reducida) | Mobile a `remote-protocol@0.14.1` / `remote-transport@0.3.2`; pruebas de conformidad e interoperabilidad con paquetes empaquetados; E2E físico Android↔Desktop (pairing QR v4, grants, sesiones, formularios, uploads, tareas, cancelación, revocación, reconexión, P2P/Relay); decidir Relay directo/VPN/autoalojado; TLS/cleartext | Mobile actualizado; informe E2E con evidencia; configuración Relay decidida; correcciones acotadas | Pairing, sesión remota, interacción, cancelación y subida funcionan en Android real + Desktop Windows/Linux sin duplicados; revocación efectiva; fallback directo/Relay probado; sin regresión en providers/config export | I0-I1, G2 | L |
| **I3 — CHATSY HOME y MAGI sobre el stack existente** | Fases 3, 4 y 6 (lado cliente) | Validar/integrar proveedor OpenAI-compatible CHATSY HOME (custom documentado; preset `chatsy-home` opcional); no runtime llama.cpp en cliente; implementar MAGI v1 (Skill/agentes configurables con subagentes/delegación), permisos por rol, salida estructurada del Verificador; Desktop anfitrión, Mobile vía remoto | Informe de capacidades CHATSY HOME; guía/config de proveedor; (opcional) preset registry; definiciones/skills MAGI; pruebas de streaming/tools/cancelación y de flujo MAGI; documentación para usuario | Conversación con streaming y tool calling contra CHATSY HOME funciona en Desktop y Mobile (o limitación documentada); modelo por rol seleccionable; MAGI produce evidencia/veredicto trazable; cancelación/error de red no dejan procesos colgados; sin cambios en CHATSY HOME | P0.3, I2 (para remoto), G3 | S/M (HOME) + S/M (MAGI) |
| **I4 — Memoria persistente compartida v1** | Fase 5 (reducida) | v1: memoria de Desktop compartida por sesiones remotas (FACT/JOURNAL, ámbitos, borrado, privacidad); opcional MCP HTTP de memoria autenticado para agentes locales de Mobile; pruebas de persistencia/conflicto/offline acotadas | Especificación de modelo de memoria y privacidad; implementación/adaptadores; pruebas de persistencia, aislamiento, borrado y conflicto; documentación | Memoria persiste tras reinicio/upgrade; sesiones remotas de Mobile acceden a la misma memoria del agente; aislamiento por ámbito; borrado efectivo; sin compartir SQLite; sin secretos en memoria | I2, I3, G4 | S/M (v1; L/XL si se añade sincronización offline total) |
| **I5 — Command Code GOAT, OpenCode y proveedores remotos** | Fase 7 (verificación) | Matriz oficial de GOAT/OpenCode (API key/CLI, modelos, streaming/tools, cuota, versiones mínimas); checklist ToS; sincronización export/import de proveedores; ajustes menores si aparecen huecos; no extracción de tokens | Informe de validación oficial y ToS; pruebas de chat/agente con modelos GOAT/OpenCode; pruebas de export/import de proveedores Desktop→Mobile | Autenticación oficial operativa; modelos del plan disponibles y ejecutables; sin credenciales fuera de almacenes previstos; sin mecanismos no autorizados; documentación de límites/cuotas | I0, I1 (identidad), G5 | S/M |
| **I6 — Empaquetado, publicación y endurecimiento** | Fases 8 y 9 (reducidas a Windows/Linux/Android) | Artefactos Windows/Linux Desktop y Android Mobile firmados; manifiestos/feed propios; E2E instalación/actualización/desinstalación; SBOM/licencias/AGPL; migración de credenciales a `safeStorage`; revisión sandbox/plugins, CORS/deep links, telemetría; regresión amplia y aceptación | Artefactos staging y runbook; informe de seguridad/privacidad; SBOM y avisos; informe de aceptación por matriz de funcionalidades | Instalar/actualizar/rollback desde feed propio; sin consultas a feeds/secretos Cherry; sin vulnerabilidades críticas abiertas conocidas; funcionalidades preservadas verificadas; propietario aprueba | I1-I5, G6 | L |

**Camino crítico recomendado:** I0 → (I1 e I2 pueden iniciarse en paralelo tras I0, con coordinación en `app.json`/builder) → I3 (validación HOME puede empezar en P0.3 antes de I1) e I5 en paralelo → I4 tras I2/I3 → I6. **Eliminado del plan:** runtime nativo llama.cpp (Fase 6 XL), adaptador CHATSY HOME L, dominio de memoria nuevo en protocolo como v1, macOS/iOS en el primer ciclo, Relay oficial como dependencia.

**Gates corregidos:**

| Gate | Decisión / contenido | Responsable |
|---|---|---|
| **G0** | Aprobación del plan corregido, alcance de plataformas/plazos y línea base de gobierno | Propietario |
| **G1** | Marca/identidad, protocolo(s) de deep link, feed/firma propios y alcance de retirada de suscripción (`cherryai*`, cuenta Cloud, Relay oficial, billing, secretos) | Propietario |
| **G2** | Aceptación E2E remoto Android/Desktop y estrategia de Relay (directo/VPN/autoalojado) | Propietario |
| **G3** | Contrato validado de CHATSY HOME (endpoint/capacidades/auth) y contrato de MAGI (roles, datos, permisos, verificación) | Propietario |
| **G4** | Modelo de memoria, ámbitos, privacidad, retención y política de conflicto | Propietario |
| **G5** | Revisión de términos de servicio/versiones de GOAT/OpenCode y política de credenciales | Propietario |
| **G6** | Aceptación final de release, seguridad, licencias/AGPL y matriz de funcionalidades preservadas | Propietario |

---

## 11. Decisiones que requieren aprobación del propietario

| ID | Decisión | Por qué bloquea | Recomendación inicial |
|---|---|---|---|
| D1 | **Contrato real de CHATSY HOME**: URL base/endpoint, auth/token, TLS/red, `/v1/models`, streaming/tool calling/contexto, si CHATSY HOME siempre está disponible y si alguna vez se quiere ejecutar llama.cpp dentro de Chatsy Studio | Determina si basta proveedor personalizado (S) o hace falta más; no se modifica CHATSY HOME | Confirmar con una instancia real; usar proveedor OpenAI-compatible; sin runtime cliente en el primer ciclo |
| D2 | **Alcance de MAGI**: qué significa Investigador/Razonador/Verificador, si son agentes separados o fases, permisos, evidencia/veredicto, modelos, persistencia, UI y relación con CHATSY HOME | Determina si basta Skill/agentes o se requiere orquestador MCP | Empezar por Skill/agentes configurables; contrato de verificación por evidencia |
| D3 | **Alcance exacto de la retirada de suscripción**: ocultar vs eliminar; qué hacer con `cherryai` gratuito, `cherryai-subscription`, cuenta Cherry Cloud, enterprise, `store-billing`, Alipay/Stripe, telemetría y secretos; tensión con "conservar todos los proveedores" | Afecta a proveedores, UI, build nativo, tiendas, privacidad y cumplimiento | Retirada comercial limpia; conservar enterprise y los 70 proveedores; decidir expresamente `cherryai*`/cuenta Cloud |
| D4 | **Relay**: usar sólo LAN/VPN/Tailscale, desplegar Relay autoalojado compatible o depender del Relay oficial Cherry | Determina infraestructura y dependencia de cuenta/entitlement Cherry; el repo no contiene servidor Relay verificado | Directo/VPN primero; Relay propio sólo si se necesita WAN; no Relay oficial por defecto |
| D5 | **Marca, identidad, versionado y distribución**: `appId`, `productName`, `desktopName`, scheme(s) (`chatsy://`/alias `cherrystudio://`), GUID NSIS, versión semántica, feed/history, certificados Windows/Android, proyecto EAS/canales, si macOS/iOS o ARM64 quedan fuera del primer ciclo, política de actualización del catálogo de modelos CherryHQ | Afecta a instalación/upgrade, deep links, OAuth callbacks, feeds, firma, coste de build | Windows/Linux x64 + Android primero; feed propio; firma propia; no reutilizar firmas/URLs Cherry |
| D6 | **Memoria compartida**: qué se comparte (hechos, journal, resúmenes, Knowledge Base), ámbitos, cifrado, retención, consentimiento, si se requiere offline en Mobile-local y política de conflicto | Define almacén/protocolo y privacidad | v1 Desktop canónico vía sesiones remotas; MCP HTTP sólo si se pide Mobile-local |
| D7 | **Command Code GOAT / OpenCode**: confirmar plan contratado (GOAT), método oficial (API key/CLI), presupuesto/cuota, aceptación de ToS, si se muestra cuota de GOAT | Determina validación y posible ajuste del preset; coste externo | Usar API key/CLI oficiales del propietario; validar antes de anunciar compatibilidad; no extraer tokens |
| D8 | **Paquetes compartidos y sincronización**: cadencia de sync, protección de ramas, uso de scope npm propio/artefactos locales si hay que modificar paquetes compartidos, política de versiones con el catálogo remoto | Sin acceso al scope `@cherrystudio` no se pueden publicar prereleases ahí; afecta al flujo Desktop↔Mobile | Sync frecuente; evitar tocar paquetes compartidos; si es necesario, scope propio/artefactos locales y contribuir upstream |
| D9 | **AGPL, marcas y licencias**: política de publicación de fuente para builds de red, avisos, uso de marcas/iconos Cherry Studio/CherryAI, licencia del código CHATSY nuevo | Obligación legal AGPL y riesgo de marca | Publicar fuente/avisos y revisar marcas con asesoría legal antes de distribuir |
| D10 | **Privacidad/telemetría**: mantener/desactivar/autohospedar Sentry, analytics, diagnósticos y subida de reportes; `PRIVACY.md`; consentimiento | Datos de usuario y dependencias Cherry | Desactivar/autohospedar lo ligado a Cherry; actualizar política |
| D11 | **Puente legacy y compatibilidad**: mantener migración/upgrade v1→v2 y `legacyBridgeTargets` Cherry (descarga Cherry Studio 2.2.2) o retirarlo/redirigirlo; decidir si el GUID/appId nuevo rompe upgrade in-place desde Cherry | Afecta a usuarios existentes y a tamaño/riesgo de código heredado | Actualizaciones CHATSY desde instalación nueva; evaluar retirar descargas CherryHQ; conservar sólo si hay usuarios que migrar |
| D12 | **Cobertura de arm64 y tiendas**: Windows/Linux ARM64, Google Play/iOS/tiendas domésticas, presupuesto EAS vs build local | Coste de CI, certificados, pruebas y mantenimiento | Diferir hasta validar x64 + Android |

---

## Anexo A — Evidencia y trazabilidad de la verificación independiente

Comandos/consultas representativas ejecutadas en solo lectura (sin modificar repos):

| Verificación | Resultado observado |
|---|---|
| `git log -1` / `git show-ref` Desktop | `HEAD`/`chatsy-development`/`main`/`origin/main`/`upstream/main` = `21dd300ffb8b0ca9f59508b92a41bebb2a41225d` (#28492) |
| `git log -1` / `git show-ref` Mobile | `HEAD`/`chatsy-development`/`main`/`origin/main`/`upstream/main` = `55e238f1bd75c49de3e4e4676b5a5d07a4e025ad` (#2567) |
| `git rev-list --left-right --count HEAD...upstream/main` | `0 0` en ambos (refs locales) |
| API GitHub `repos/CherryHQ/cherry-studio/commits/main` | `6ecd3a2ba1a902b9c52dda645244d44f7fc49635` (#28544, 2026-12-17T18:45:37Z) → ref local Desktop obsoleto |
| API GitHub `repos/CherryHQ/cherry-studio-app/commits/main` | `55e238f1bd75c49de3e4e4676b5a5d07a4e025ad` → coincide con Mobile local |
| `package.json` Desktop/Mobile | Versiones de stack confirmadas (§3 C1-C2); paquetes compartidos (§3 C12) |
| `packages/providers.json` | 70 proveedores; IDs y metadatos de auth revisados; 3 CLI-only |
| `packages/remote-protocol/CHANGELOG.md` y `remote-transport/CHANGELOG.md` | 0.13.0 ya incluye Relay/QR v4 y capacidades anteriores (uploads 0.4, checksum 0.5, summaries 0.6, endpoints 0.7, tasks 0.8, model selection 0.10, forms 0.12); 0.14.0 añade avatares y conteo de turnos; transport 0.3.1/0.3.2 sólo actualizan dependencia |
| `packages/design-tokens/src/styles/tokens/typography.css`, `scripts/sync-desktop.ts` Mobile | Tokens mobile-owned (fork Vercel Brand); sync sólo de iconos/manifest — corrige a NOVA |
| `src/main/services/AppUpdaterService.ts`; `electron-builder.yml`; `dev-app-update.yml` | Feed `releases.cherry-ai.com`, `RELEASE_HISTORY_URL`, `X-Edition: global`, `verifyUpdateCodeSignature: false`, descarga con `autoDownload=false` |
| `src/main/data/db/schemas/userProvider.ts`, `ProviderService.ts`; `safeStorage` en Copilot/MCP OAuth/remoteAccess | Credenciales de proveedor Desktop en claro; otros secretos con protección OS |
| `src/renderer/services/oauth.ts`, `scripts/release/js-bundle-cache.js` | Secretos VITE de proveedor en renderer si están configurados en build |
| `plugins/withCloudSigning.js`, `plugins/withDiagnostics.js`, `app.config.ts` Mobile | Secretos Cherry embebidos en `Info.plist`/strings Android con `tools:keep` |
| `src/main/features/apiGateway/app.ts`, `src/main/services/protocol/ProtocolService.ts` | CORS `origin: true`; broadcast por defecto de deep links con `TODO(security)` |
| `app.json`/`app.config.ts` Mobile | EAS `80096eaf-...`, bundle IDs/scheme Cherry, `NSAllowsArbitraryLoads: true`, `usesCleartextTraffic: true`, 13 locales, plugins de secretos |
| `src/main/services/cherryCloud/*`, `src/main/ipc/handlers/cherryCloud.ts`, `src/renderer/components/**/CherryCloud*`, `SubscriptionSettings.tsx`, `ProfileSettings.tsx` | Acoplamientos de suscripción Desktop confirmados |
| Mobile `src/app/subscription.tsx`, `src/frontend/appShell/cloud/*`, `modules/store-billing/*`, `cloudModelOffers/Lock`, `officialRelayGrant.ts`, `billingChannel.ts` | Acoplamientos de suscripción/billing/Relay Mobile confirmados |
| `packages/provider-registry/src/providers/commandcode.ts`, `opencode.ts`; `localAgents.ts`; `acpPresets.ts`; `agent-runtime-opencode-acp` | Proveedores y presets GOAT/OpenCode existentes confirmados |
| Documentación pública Command Code / OpenCode (2026-12-17) | GOAT = plan de suscripción con Provider API oficial; Go = suscripción OpenCode con API key; no requieren adaptador nuevo |
| `resources/builtin-agents/*/agent.json`, `builtinAgentCapabilities.ts`, `agent-behavior`, `AgentDelegationService.ts`, `SubagentCoordinator.ts` | Primitivas reutilizables para MAGI confirmadas; built-in nuevos requieren código |
| `src/main/ai/mcp/servers/agentMemory.ts`, `memory.ts`; Mobile `agentSystemPrompt.ts` | Memoria por agente solo Desktop; Mobile sin memoria persistente |
| `packages/provider-registry/README.md`, `src/renderer/pages/settings/ProviderSettings/ProviderList/ProviderEditorDrawer.tsx`, Mobile `provider` README/catalog | Soporte existente de proveedores personalizados OpenAI-compatibles clave para CHATSY HOME |

---

## Anexo B — Errata rápida sobre `CHATSY_STUDIO_MASTER_AUDIT.md`

| Referencia NOVA | Corrección |
|---|---|
| L44/L720/L825/L1195-1196 | Mobile 0.13.0 ya incluye uploads, checksum, paginación, endpoints, tareas, selección de modelo y formularios; 0.14.0 añade avatares/conteo de turnos; `remote-transport` 0.3.2 sólo cambia dependencia. |
| L990/L1054 | `design-tokens` Mobile ya no se sincroniza desde Desktop (sólo iconos); tokens son mobile-owned. |
| L712-717/L1049 | `relay-client`/`relay-protocol` son dependencias npm/catálogo, no paquetes fuente del workspace Desktop. |
| L23/L41/L865 | "0/0 y limpio" sólo aplica a refs locales obsoletos; el `main` remoto de Desktop ya avanzó; hay no rastreados en Desktop. |
| Fases 3 y 6 | El adaptador L y el runtime nativo XL sobran si CHATSY HOME expone OpenAI-compatible y conserva llama.cpp; usar proveedor custom/preset. |
| Fase 4 / D2 | MAGI tiene roles concretos (Investigador/Razonador/Verificador); usar agentes/Skills/subagentes existentes antes que runtime nuevo. |
| Fase 7 / D8 | GOAT es un plan de Command Code con Provider API oficial; OpenCode ya integrado; validar en lugar de desarrollar adaptador. |
| R8/L979 | Añadir secretos embebidos en binarios Mobile y secretos VITE como riesgos; los primeros son extraíbles del APK/IPA. |
| R2/L839-844 | Elevar a defecto el hecho de que `performUpdateCheck` descarga aunque `autoDownload=false`; corregir antes de distribuir. |
| R3/L720 | Reclasificar riesgo de desalineación remota a Medio: el trabajo real es aceptación E2E, no incompatibilidad funcional. |

---

## Cierre

**Estado de esta entrega:** revisión independiente completada en modo solo lectura. Se creó únicamente `CHATSY_STUDIO_INDEPENDENT_REVIEW.md`; no se modificó código, configuración, credenciales, CHATSY HOME ni repositorios upstream. No se inició la implementación.

**Siguiente paso:** el propietario revisa este documento y responde a las decisiones D1-D12 (§11), en especial D1 (CHATSY HOME), D2 (MAGI), D3 (retirada de suscripción) y D5 (marca/plataformas). Tras su aprobación se ejecuta I0 sin cambios funcionales (fetch/verificación, gobierno, línea base y validación del endpoint CHATSY HOME).

*Fin de CHATSY_STUDIO_INDEPENDENT_REVIEW.md*

