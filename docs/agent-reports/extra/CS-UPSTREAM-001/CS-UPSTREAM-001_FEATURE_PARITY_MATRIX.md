# CS-UPSTREAM-001 — Matriz de paridad funcional y hallazgos

- **Misión:** CS-UPSTREAM-001 (auditoría comparativa read-only).
- **Fecha:** 2026-12-28.
- **Baseline CHATSY:** `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`, versión `0.4.1`, árbol limpio.
- **Referencia upstream:** Cherry Studio `v2.2.12` = `947ccd131c09475d56b60d5c42ef23fd3d114d59` (copia independiente en `upstream-reference`).
- **Ancestro común:** `31451eff9af13ae408608ebf5190a58469490533` (2026-12-21).
- **Ventana comparada:** 334 commits upstream sobre el ancestro; 60 commits CHATSY sobre el ancestro; 2 780 archivos tocados por upstream; 1 117 archivos de divergencia CHATSY. v2.2.11 no es ancestro de v2.2.12 (merge-base `da40de8c84`; 178 commits exclusivos de v2.2.12).
- **Evidencia base:** `evidence/baseline-verification.txt`, `evidence/upstream-commit-catalog.tsv`, `evidence/upstream-from-ancestor-commits.txt`, `evidence/chatsy-commits-above-ancestor.txt`, `evidence/package-diff-up-vs-chatsy.txt`, `evidence/electron-builder-diff.txt`, `evidence/provider-registry-delta.txt`, `evidence/schema-build-delta.txt`, `evidence/local-ai-summary.txt`.

> **Cómo leer esta matriz.** Cada hallazgo tiene los campos exigidos por la misión. `Estado CHATSY` distingue código presente, adaptado, ausente o deliberadamente deshabilitado; no se infiere que un test upstream verde se haya reproducido aquí (auditoría estática). Las estimaciones de esfuerzo (`XS < 0,5 d`; `S 0,5–1,5 d`; `M 2–4 d`; `L 4–7 d`; `XL > 1 semana`) son orientativas e incluyen pruebas focalizadas, no laboratorio completo de release ni empaquetado. La recomendación usa exclusivamente `ADOPT`, `ADAPT`, `KEEP OURS`, `ALREADY PRESENT`, `INVESTIGATE`, `DEFER` o `REJECT`.

## 0. Resumen por subsistema

| Subsistema | Hallazgos | Predominio | Lectura ejecutiva |
|---|---:|---|---|
| A. UI/UX (mascota, avatares, Minimal Mode, chat/timeline, notificaciones, accesibilidad) | 9 | ADAPT / DEFER | Upstream trae pulido y features de interfaz de bajo riesgo; Minimal Mode y StreamText con parche se difieren. |
| B. CHAT (proveedores, razonamiento, streaming, búsqueda, modelo, historial) | 10 | ALREADY PRESENT + ADAPT / DEFER | La compatibilidad crítica U03 ya está adaptada; el tren de parches SDK se difiere. Catálogo de modelos y fixes pequeños son adoptables. |
| C. TASTE | 4 | KEEP OURS | No existe equivalente upstream; TASTE, su memoria y su cifrado con Vault son propiedad canónica CHATSY. |
| D. LOCAL AI | 5 | ALREADY PRESENT / DEFER | Watchdog U04-01 ya integrado; pila gestionada GGUF/MLX/Ryzen queda diferida a evaluación CHATSY HOME. |
| E. WORK | 10 | ALREADY PRESENT / ADAPT / DEFER | P01–P05 y CS-WORK-001/002/003 ya integrados; features grandes de runtime (leases, Pi RPC, CLI upgrade) se difieren. |
| F. SKILLS / plugins / extensiones | 5 | ADAPT / DEFER / KEEP OURS | Plataforma de agent-plugins upstream es XL y toca migración 0065; se difiere. Frontera de consentimiento CHATSY se preserva. |
| G. ARTIFACTS / documentos / preview | 5 | ALREADY PRESENT / ADOPT | Núcleo idéntico a v2.2.10; solo hay mejoras pequeñas de preview/markdown y la reubicación de herramientas bajo plugins (diferida). |
| H. SEGURIDAD / PORTABILIDAD | 10 | KEEP OURS / ADAPT / REJECT | Vault, preboot portable, updater, empaquetado y política cloud son CHATSY; se adoptan lotes pequeños de hardening y se rechaza lo comercial. |

---

## A. UI/UX

### A-01 — Actualizaciones del sistema de avatares (mascota/agentes)
- **Subsistema:** A — UI/UX · avatares, mascota, animación.
- **Descripción:** Upstream separa Avatar/Emoji/Upload en el selector, permite color personalizado `#rrggbb` y ajusta contraste del avatar Cherry IP (`#29791`); añade avatares por defecto aleatorios/derivados de ID para agentes (`#29689`); detiene la animación de avatar tras turnos interrumpidos (`#29851`).
- **Estado upstream:** Presente en v2.2.12 (`2e42848b85`, `b876af8427`, `4f609ed08e`); `packages/cherry-avatar/src/presets.ts` añade `CherryIpCustomColor`, `hex-*`, paleta custom y cambia el color por defecto a `cherry`.
- **Estado CHATSY:** Parcial. Tiene `packages/cherry-avatar` (motor SVG/spring, 11 outfits, estados, colores) y `AvatarPicker` con pestañas `cherry-ip`/`emoji`, upload por arrastre y `ChatsyAvatar` propio (tokens/identidad CHATSY). No tiene pestaña Upload separada, ni color personalizado, ni defaults por ID/aleatorios de agente, ni el stop de animación. CHATSY conserva `DEFAULT_CHERRY_IP_COLOR = 'cobalt'` y avatar de marca `ChatsyAvatar`.
- **Archivos/commits:** upstream `2e42848b85` (`AvatarPicker.tsx`, `CreateAvatarPicker.tsx`, `packages/cherry-avatar/src/presets.ts`, locales, 43 archivos), `b876af8427` (`presets.ts`, `resourceEntityIcon.tsx`, `AgentSelector`, `AgentSessionMessages`, etc., 38 archivos), `4f609ed08e` (`deriveCherryIpState.ts`, `CherryIpAvatar.tsx`, `ChatMessage` avatar); CHATSY `packages/cherry-avatar/src/presets.ts`, `src/renderer/components/Avatar/*`, `src/renderer/components/resourceCatalog/dialogs/components/AvatarPicker.tsx`.
- **Evidencia:** diff CHATSY↔v2.2.12 de `packages/cherry-avatar` y `AvatarPicker.tsx` (231/103 líneas); `git grep` confirma ausencia de `customColor`/`hex-` en CHATSY y presencia de `Upload` solo como overlay; `packages/cherry-avatar` presente en ambos.
- **Beneficio:** Mejor personalización de identidad sin perder la marca CHATSY; agentes nuevos con avatar distinguible; menos animación residual.
- **Dependencias:** Navegador de archivos/upload existente; `preference` no requerida para color (sí target-key si se añade setting nuevo); regenerar locales es-MX/es-ES y, si aplica, `chatsy:branding:check`.
- **Riesgo:** Bajo-medio. El cambio de color por defecto `cobalt→cherry` rompería identidad CHATSY si se importa literal; conflicto de tokens `chatsy-avatar` y de tests existentes; no mezclar `ChatsyAvatar` con tokens Cherry IP sin regla de precedencia.
- **Portabilidad:** Sin impacto de datos; activos ya empaquetados. Mantener `ChatsyAvatar` en perfiles existentes.
- **Compatibilidad TASTE/Vault:** Ninguna (avatares no son credenciales ni preferencias TASTE).
- **Licencia:** Código upstream MIT/AGPL del repositorio Cherry Studio; `cherry-avatar` propio del monorepo; conservar avisos existentes. No introduce dependencias nuevas.
- **Esfuerzo:** S–M · **Prioridad:** P2 · **Recomendación:** `ADAPT` (preservar default `cobalt`/ChatsyAvatar y adaptar upload/color/defaults por agente; `#29851` puede ir como `ADOPT` separado).

### A-02 — Minimal Mode experimental (Work/Chat workspace)
- **Subsistema:** A — UI/UX · layout, navegación, launchpad.
- **Descripción:** Modo opcional de Labs con inicio de Agente, historial de conversaciones buscable, launchpad compacto, controles de retorno/detach, atajos por modo y preferencia persistente `ui.mode = 'minimal'`; Efficiency sigue por defecto. Al salir cierra pestañas salvo Agent.
- **Estado upstream:** Presente (`3293adc033 feat(minimal-mode): add experimental Work and Chat workspace (#21053)`, 193 archivos). Incluye `useMinimalMode.ts`, `MinimalSettingsHome.tsx`, `MinimalModelConnection.tsx`, cambios en `ChatAppShell`, `ConversationShell`, `ComposerSurface`, `GlobalSearch`, `MiniApp`, `NotificationCenter`, sidebar y locales.
- **Estado CHATSY:** Ausente (`git grep minimalMode` = 0 coincidencias en `src`). CHATSY conserva su shell v2.2.10 + capa funcional v0.3.1/branding.
- **Archivos/commits:** upstream `3293adc033` (`src/renderer/hooks/useMinimalMode.ts`, `src/renderer/pages/settings/MinimalSettingsHome.tsx`, `src/renderer/components/chat/shell/*`, `src/renderer/pages/agents/*`, `src/renderer/components/GlobalSearch/*`, `packages/*` sin dependencia nueva de runtime); preferencia en `target-key-definitions.json`.
- **Evidencia:** `git show --stat 3293adc033`; grep CHATSY 0 vs upstream 52 archivos/coincidencias; body de PR en `git show -s 3293adc033` (“Opt-in Labs setting… Efficiency mode remains default”).
- **Beneficio:** Alternativa compacta para Work; no exigida para paridad funcional ni para TASTE/Vault/portabilidad.
- **Dependencias:** `ui.mode` en target keys/preferences generadas; 19 catálogos de locales + es-MX; E2E de ventana/atajos; revisión de marca CHATSY.
- **Riesgo:** Alto de conflicto superficial en shell/sidebar/composer y de regresiones de navegación; experimental upstream; cambios en `HtmlArtifactsPopup`/`MiniApp` podrían tocar UI branding; no es necesario para el núcleo.
- **Portabilidad:** Preferencia nueva (`ui.mode`) debe migrar/leerse segura; no cambia layout de datos; si se adopta, debe preservar `chatsy-data` y no abrir ventanas/registro adicional.
- **Compatibilidad TASTE/Vault:** Ninguna directa; el launchpad/settings debe mantener los accesos a TASTE/Vault sin saltarse bloqueo.
- **Licencia:** Código upstream del mismo proyecto; sin nuevas dependencias.
- **Esfuerzo:** XL · **Prioridad:** P4 · **Recomendación:** `DEFER` (solo si producto aprueba Labs; opt-in, default Efficiency, con E2E y branding CHATSY).

### A-03 — Ocultar cabecera de mensaje y nombre del asistente en barra superior
- **Subsistema:** A — UI/UX · chat/mensajes, preferencias.
- **Descripción:** Nuevo ajuste “Show message header” (`chat.message.show_header`) para estilo burbuja; al ocultarlo, el nombre/avatar del asistente se muestra en la barra superior (`ConversationIdentityCapsule`, `ConversationTopBarLayout`, `useCompactLevel`) y las respuestas importadas fusionadas ganan copiar/exportar.
- **Estado upstream:** Presente (`f1daa11a1b`, `c46bf820ea`; 43 + 37 archivos).
- **Estado CHATSY:** Ausente (`git grep showMessageHeader/show_header` = 0 en `src`); CHATSY mantiene `MessageFrame`/`MessageHeader` de v2.2.10 con pequeños cambios propios (diff 264/105 líneas frente a v2.2.12, principalmente por la feature upstream).
- **Archivos/commits:** upstream `f1daa11a1b` (`MessageContentProvider.tsx`, `MessageFrame.tsx`, `MessageHeader.tsx`, `useMessageListRenderConfig.ts`, `ChatPreferenceSections.tsx`, `target-key-definitions.json`, `MessageGroup.tsx`, `types.ts`), `c46bf820ea` (`ConversationIdentityCapsule.tsx`, `ConversationShell.tsx`, `ConversationTopBarLayout.tsx`, `useCompactLevel.ts`, `useMessageHeadersHidden.ts`, `ChatConversationControls.tsx`, `AgentLabel.tsx`); CHATSY `src/renderer/components/chat/messages/*`.
- **Evidencia:** comparación de archivos CHATSY↔v2.2.12 (useMessageHeadersHidden nuevo en upstream); `git grep` CHATSY sin clave; catálogo upstream.
- **Beneficio:** Más espacio de lectura y coherencia de identidad en conversaciones; feature visible de paridad.
- **Dependencias:** `chat.message.show_header` en `target-key-definitions.json` + `preferenceSchemas.ts`; 19 locales (es-MX/es-ES); tests de `MessageGroup`, `ChatPreferenceSections`, `ConversationIdentityCapsule`.
- **Riesgo:** Bajo-medio: cambios en layout de cabecera y render config; puede chocar con ajustes de `ChatPreferenceSections` si CHATSY tocó secciones de chat; requiere prueba visual/E2E.
- **Portabilidad:** Preferencia nueva portable con backup/default; sin binarios ni red.
- **Compatibilidad TASTE/Vault:** Sin interacción; no altera inyección de TASTE ni Vault.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** M · **Prioridad:** P2 · **Recomendación:** `ADAPT` (aplicar ambos commits, adaptar a locale es-MX y estilo CHATSY).

### A-04 — Grupos de proceso vivos: plegado, compactación y movimiento
- **Subsistema:** A — UI/UX · timeline de herramientas/razonamiento.
- **Descripción:** Grupos de proceso vivos con cabecera compacta y vista previa de una línea del último paso, preferencia para expandir todos los pasos vivos, colapso de turnos completados en un solo grupo “Processed”, mejor animación/retry y plegado de búsquedas/web/MCP/shell homogéneas en filas expandibles; backports `#30042`/`#30152` refinan plegado y transiciones.
- **Estado upstream:** Presente (`f47ed5acec`, `2af282a466`, `ca6f0a0005` en parte UI, `947ccd131c`; más `a67b139725` fixtures). Incluye `toolGroupFold.ts`, `shellCommandProgram.ts`, cambios en `MessagePartsRenderer`, `MessageProcessGroup`, `MessageListProvider`, `MessageFrame.headerVisibility`, locales.
- **Estado CHATSY:** Parcial: tiene grupos de proceso base (`MessagePartsRenderer.tsx`, `MessageProcessGroup.tsx`, `toolGroupDigest.ts`; divergencia propia desde ancestro de solo 11/7 líneas) pero no `toolGroupFold.ts`, `shellCommandProgram.ts` ni la compactación/folding nueva. `git diff` CHATSY↔v2.2.12: 552 líneas en `MessagePartsRenderer`, 153 en `MessageProcessGroup`, 72 en `toolGroupDigest`.
- **Archivos/commits:** upstream `f47ed5acec` (35 archivos), `2af282a466` (42 archivos), `947ccd131c` (10 archivos), parte UI de `ca6f0a0005` (43 archivos; el mismo commit trae `commandPolicy/shellProgramExtractor.ts` y `toolResult.ts`); CHATSY `src/renderer/components/chat/messages/blocks/*`, `hooks/useMessageDisclosureState.ts`, `ChatPreferenceSections.tsx`.
- **Evidencia:** `git show --stat` de los commits; `git diff --stat ef8079..947ccd -- MessagePartsRenderer.tsx MessageProcessGroup.tsx toolGroupDigest.ts`; ausencia de `toolGroupFold.ts`/`shellCommandProgram.ts` en CHATSY.
- **Beneficio:** Reduce ruido visual en turnos largos/agentes; mejora legibilidad y rendimiento percibido; base para tool timeline y commentary.
- **Dependencias:** Preferencia `chat.message.expand_live_steps` (target-key), locales es-MX; `ca6f0a0005` mezcla política de aprobación (`shellProgramExtractor`) que debe revisarse/separarse (ver E-09/H-03) antes de aplicar el backport completo; E-10 estados de sesión ya adaptados.
- **Riesgo:** Medio: lógica de plegado/expansión y animación; el diff de `ca6f0a0005` toca `commandPolicy` (seguridad) además de UI; puede requerir ajustes por cambios CHATSY en `MessagePartsRenderer` (branding/estados); no afecta datos persistidos salvo preferencia nueva.
- **Portabilidad:** Sin impacto; preferencia local portable.
- **Compatibilidad TASTE/Vault:** Sin impacto; solo render de bloques de mensaje.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** L (4–6 d) · **Prioridad:** P2 · **Recomendación:** `ADAPT` (aplicar UI en commits separados; excluir/revisar `commandPolicy` de `ca6f0a0005` hasta aprobación de seguridad).

### A-05 — Tool timeline: evidencia de escritura/edición y chips de web fetch
- **Subsistema:** A — UI/UX · timeline de herramientas.
- **Descripción:** El timeline muestra nombres de archivo en Write/Edit, rangos de edición y conteos de líneas verificados (`#29787`), y chips de fuente (favicon/URL) en filas de web fetch agrupadas (`#29916`).
- **Estado upstream:** Presente (`de09b404e0`, `daa37d7db5`). `de09b404e0` toca `packages/agent-runtime-acp/src/filePatches.ts` (nuevo, 317 líneas), `tools.ts`, `client.ts`, `harness.ts`, `projection.ts` y ~20 runtimes ACP; `daa37d7db5` toca `WebFetchTool.tsx` y tests.
- **Estado CHATSY:** Ausente. Tiene `AgentExecutionTimeline.tsx` base y `ToolPartRenderer`/`WebFetchTool` de v2.2.10; no `filePatches.ts` ni chips de fuentes; CHATSY tiene divergencias en paquetes de runtime por U02-03/U02-04a/U05-02/CS-FIX-001.
- **Archivos/commits:** upstream `de09b404e0` (`packages/agent-runtime-acp/src/filePatches.ts`, `packages/agent-runtime-*/src/tools.ts`, `src/renderer/.../AgentExecutionTimeline.tsx`, `AgentToolCallCard.tsx`, `ToolPartRenderer.tsx`), `daa37d7db5` (`src/renderer/components/chat/messages/tools/agent/WebFetchTool.tsx`); CHATSY `WebFetchTool.tsx` y paquetes de runtime propios.
- **Evidencia:** `git show --stat` de ambos; diff CHATSY↔v2.2.12 de `WebFetchTool.tsx`/paquetes; ausencia de `filePatches.ts` en CHATSY.
- **Beneficio:** Trazabilidad visual de cambios de archivos y fuentes web; reduce ambigüedad en auditoría de acciones del agente.
- **Dependencias:** `de09b404e0` requiere adaptar también `packages/agent-runtime-claude-code`/ACP/otros proveedores y `projection` (CHATSY con cambios propios CS-DEV/CS-WORK); `daa37d7db5` es independiente y de bajo riesgo; `E-04` (leases/sharing) no es requisito estricto.
- **Riesgo:** Medio-alto el conjunto ACP multi-paquete (20+ runtimes, posible conflicto con `packages/agent-runtime-pi-durable`/`agent-runtime-claude-code` modificados); bajo para chips web fetch. No cambia datos persistidos.
- **Portabilidad:** Sin impacto de datos; solo render/proyección.
- **Compatibilidad TASTE/Vault:** Sin impacto.
- **Licencia:** Código upstream del proyecto (MIT); sin deps nuevas.
- **Esfuerzo:** L el timeline; XS los chips · **Prioridad:** P3 · **Recomendación:** `ADAPT` (separar `daa37d7db5` como `ADOPT` rápido; adaptar `de09b404e0` tras revisar los paquetes runtime).

### A-06 — Commentary de agente, fases y guía de progreso
- **Subsistema:** A — UI/UX + prompts · mensajes de agente.
- **Descripción:** Soporte de fases de mensaje (`commentary`, respuesta parcial, respuesta final) y guía editable de commentary por agente; renderizado, copia y auto-lectura asociados.
- **Estado upstream:** Presente (`9ee486ff3c`; 38 archivos: `buildAgentPrompt.ts`, `MessagePartsRenderer.tsx`, `messagePartLayouts.ts`, `messageMenuBarActions.tsx`, `AgentPromptField.tsx`, 19 locales).
- **Estado CHATSY:** Ausente; CHATSY tiene prompt builder con integración TASTE/CS-WORK y render de mensajes base con divergencias pequeñas. No existe el concepto de fases en `MessagePartsRenderer` ni en el prompt.
- **Archivos/commits:** upstream `9ee486ff3c`; CHATSY `src/main/ai/agents/prompt/buildAgentPrompt.ts`, `src/renderer/components/chat/messages/blocks/MessagePartsRenderer.tsx`, `messagePartLayouts.ts`, `AgentPromptField.tsx`.
- **Evidencia:** `git show --stat 9ee486ff3c`; búsqueda CHATSY sin fases/commentary guidance; catálogo upstream.
- **Beneficio:** Mejor progreso visible en agentes largos; separación clara de respuesta parcial/final; menos mensajes “ruidosos”.
- **Dependencias:** Prompt de agente (coexistir con inyección TASTE y reglas globales CS-WORK-003), i18n 19 locales/es-MX, editores de prompt de agente; UI de proceso (A-04) recomendable.
- **Riesgo:** Medio: modifica system prompt y render de mensajes; puede solaparse con dedupe TASTE en `buildAgentPrompt.ts`/`promptContext.ts`; necesita pruebas de no regresión de prompts y render.
- **Portabilidad:** Sin datos nuevos obligatorios; posible preferencia/campo de agente (respetar migración si toca DB; verificar schema).
- **Compatibilidad TASTE/Vault:** El prompt debe preservar el bloque TASTE y no tratarlo como commentary; Vault no interviene.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** M · **Prioridad:** P3 · **Recomendación:** `ADAPT`.

### A-07 — Rendimiento de renderizado de chat: StreamText y scroll
- **Subsistema:** A — UI/UX · rendimiento de chat.
- **Descripción:** Aísla actualizaciones de mensajes, detiene trabajo redundante de animación, reduce recálculos de scroll al transmitir y sustituye `StreamWait`/glifos por un pipeline más ligero; requiere parche de `@radix-ui/react-scroll-area` y cambios en `MessageListProvider`.
- **Estado upstream:** Presente (`8aeb57a077`; 83 archivos, + tests; incluye `patches/@radix-ui__react-scroll-area@1.4.0.patch`, `pnpm-lock.yaml`, `StreamText/*`, `MessageListProvider.tsx`).
- **Estado CHATSY:** Ausente en su forma nueva; CHATSY tiene `StreamText` de v2.2.10 con `paint.ts`, `glyphs.ts`, etc. `git diff` CHATSY↔v2.2.12: StreamText 16 cambios + glyphs eliminado (102), paint 195, StreamWait 104, MessageListProvider y patch nuevos.
- **Archivos/commits:** upstream `8aeb57a077`; CHATSY `src/renderer/components/StreamText/*`, `MessageListProvider.tsx`.
- **Evidencia:** diff de archivos StreamText y `patches/`; `pnpm-workspace.yaml` upstream añade patch scroll-area; CHATSY no lo tiene.
- **Beneficio:** Menos redraws y mejor respuesta de UI en respuestas largas; mejora percibida de rendimiento.
- **Dependencias:** Parche `@radix-ui/react-scroll-area@1.4.0` + lockfile o adaptación del código sin el parche; pruebas de render; no debe arrastrar otros bumps de SDK.
- **Riesgo:** Medio: cambio de pipeline de pintado/animación y parche de dependencia; puede ser sensible a versión exacta de Radix; regresiones visuales/scroll; el lockfile CHATSY es parte de portabilidad reproducible.
- **Portabilidad:** Un parche/lockfile más debe validarse con `pnpm install --frozen-lockfile` y build portable; sin cambios de datos.
- **Compatibilidad TASTE/Vault:** Sin impacto.
- **Licencia:** Código upstream + parche MIT del paquete Radix; conservar avisos.
- **Esfuerzo:** M (2–3 d con validación de parche) · **Prioridad:** P2/P3 · **Recomendación:** `ADAPT` (preferir slice de producto + parche aislado, verificado con lockfile reproducible; si no se puede aislar el parche, pasar a `DEFER`).

### A-08 — Desacoplar centro de notificaciones de la entrega del SO
- **Subsistema:** A — UI/UX + notificaciones.
- **Descripción:** El centro de notificaciones deja de registrar turnos de conversación (respuestas, tareas de conversación); estos siguen mostrando toast en primer plano y notificación del SO en segundo plano. Los switches de categoría del centro ya no bloquean notificaciones del SO; clic en notificación OS navega directo sin registro.
- **Estado upstream:** Presente (`7e350c0245`; 14 archivos, +619/–199; nota de decisión `2026-12-24-notification-center-os-decoupling.md`).
- **Estado CHATSY:** Ausente; CHATSY tiene `NotificationCenter.tsx` y `NotificationService.ts` de v2.2.10 con acoplamiento centro/OS y solo +3 líneas propias desde ancestro en `NotificationService.ts`. `src/shared/types/notification.ts` no incluye `task-completion`/`queue-completion`/`task-result` ni `messageId`.
- **Archivos/commits:** upstream `7e350c0245` (`NotificationService.ts`, `NotificationRecordService.ts`, `notificationActivation.ts`, `ConversationNotificationRuntime.tsx`, `shared/types/notification.ts`, `shared/ipc/schemas/notification.ts`, tests); CHATSY `src/main/services/NotificationService.ts`, `src/renderer/components/NotificationCenter.tsx`, `ConversationNotificationRuntime.tsx`.
- **Evidencia:** `git diff ef8079..947ccd -- src/shared/types/notification.ts` (diferencia de tipos); diff CHATSY contrario de 137 líneas en `NotificationService.ts`; nota upstream y lista de call sites.
- **Beneficio:** Reduce ruido del centro y aumenta valor de notificaciones relevantes; mantiene avisos OS independientes; UX más clara.
- **Dependencias:** Revisar call sites de Cherry Cloud/CherryAI/usage del upstream y mapearlos a política CHATSY (sin cloud); A-04/E-08 pueden compartir eventos de conversación; locales sin claves nuevas; tests de `NotificationService`.
- **Riesgo:** Medio: cambia semántica de notificaciones y unread badge; migración no destructiva (oculta filas legacy de conversación); debe conservar toasts/OS y no tocar notificaciones de backups/agenda; CHATSY no debe activar notificaciones Cherry Cloud.
- **Portabilidad:** Sin cambios de rutas; retención de 30 días existente; no añade red.
- **Compatibilidad TASTE/Vault:** Sin impacto directo; no exponer contenido de TASTE/Vault en toasts/OS.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** M (2–3 d) · **Prioridad:** P2 · **Recomendación:** `ADAPT` (retirar/mapear call sites Cherry Cloud; mantener política de privacidad CHATSY).

### A-09 — Lote de pulido UI/UX, accesibilidad, responsive y tooltips
- **Subsistema:** A — UI/UX · accesibilidad, ventanas estrechas, tooltips, iconos.
- **Descripción:** Upstream agrupa correcciones pequeñas: suprimir tooltips redundantes (`65ab824258`, 146 archivos), `useTrailingEdgeSnap` y filas de chat (`2b39560c53`), resumen de tokens fijo al hacer scroll (`470cccd9e3`), icono de edición tipo lápiz (`2b6c22bccf`), iconos con prefijo en pestañas (`432d7599af`), y fixes de foco/scroll/ventanas estrechas en knowledge, resource-list, archive, extensions, work menu (`9bce588eff`, `3a55549e8f`, `81aebce8b6`, `82a0d8f60e`, `95d888e5ca`, `1d93aabbd6`, `55981063ea`, `4b02ff4786`, `362c08216c`, `6df8555aaa`, `7d611e8c96`, `0f284811e9`, `5babf768c7`, `ac1ec941bc`, `bb6fd3e1d3`, `835a5362de`, `18cfabc113`, `e414b8e1f6`, `ae43b9e294`, `c3107199ae`, `bda0380c99`, `970e5c606a` paintings, entre otros).
- **Estado upstream:** Presente (muchos commits pequeños; el catálogo los lista en `ui`).
- **Estado CHATSY:** Ausente en su mayoría; CHATSY comparte base v2.2.10 y tiene pocos cambios propios en esos archivos (`ChatPreferenceSections` no tocado; componentes UI base). La localización es-MX y branding CHATSY requieren adaptación de claves nuevas.
- **Archivos/commits:** ver lista representativa arriba; principales `src/renderer/components/**`, `src/renderer/pages/settings/**`, `src/renderer/pages/agents/**`, `resources/*` cuando aplique; CHATSY `src/renderer/i18n/locales/es-mx.json` y generador de claves.
- **Evidencia:** catálogo upstream por asunto; comparación de diff CHATSY↔upstream en componentes UI; `scripts/chatsy/check-chatsy-artifacts.mjs`/`chatsy:branding:check` para límites.
- **Beneficio:** Accesibilidad (foco/teclado/tooltips), usabilidad en ventanas pequeñas y zoom alto, coherencia visual; muy bajo riesgo funcional por lote.
- **Dependencias:** Aplicar por lotes pequeños; actualizar 19 locales + es-MX; evitar commits que tocan Phone Remote/relay (fuera de CHATSY); no importar cambios que oculten avisos de error; tests renderer focalizados.
- **Riesgo:** Bajo por commit; riesgo agregado de conflictos de contexto y de locales; algunos cambios tocan `Sidebar`, `ResourceList`, `GlobalSearch`, `Paintings` y `Extensiones`; revisar que no alteren consentimiento de catálogos remotos (F-04) ni la marca CHATSY.
- **Portabilidad:** Sin impacto de datos; nuevos textos requieren es-MX; activos/iconos deben pasar `chatsy:branding:check`.
- **Compatibilidad TASTE/Vault:** Sin impacto; accesibilidad de paneles TASTE/Vault no debe degradarse.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** M (por lotes) · **Prioridad:** P2 · **Recomendación:** `ADAPT` (lote priorizable de bajo riesgo; excluir Phone Remote/relay y cloud).

---

## B. CHAT

### B-01 — Slice de compatibilidad de proveedores U03-01..U03-05 ya integrado
- **Subsistema:** B — CHAT · proveedores, streaming, parámetros.
- **Descripción:** CHATSY ya incorporó dialecto `developer` y fallback acotado (`U03-01`), normalizaciones de endpoint/esquema/effort/niveles Gemini (`U03-02`), namespace de IDs y presupuestos Anthropic (`U03-03`), política de presets en copias (`U03-04`) y slice seguro de Responses API (`U03-05`), con commits y pruebas focalizadas documentados.
- **Estado upstream:** Presente en v2.2.12 (`6b066fef48`, `c87d98888e`, `141ab5f6d7`, `6cb02b0847`, `98c1f48270`, `149c406ecb`, `10900a54bd`, `475e94d51c`, `73f78c7fe9`, `14e1e22686`, `81a9b683b8`, `c12fe03d82`, `6cdb1764f4`, `a5b77f615c`, `6e4a8fbf7b`).
- **Estado CHATSY:** Adaptado e integrado en `chatsy-integration`: `bc632e96c7`, `f9eacd3dab`, `490a4f9107`, `606b1fd9bb`, `d9d99c5a20`; commits/verificación en `docs/agent-reports/extra/CS-DEV-003_UPSTREAM_ADAPTATION.md` y `CS-DEV-003_PROVIDER_COMPATIBILITY.md`. Quedan fuera deliberadamente U03-06/U03-07, parches SDK/lockfile del commit U03-05 y U06-01.
- **Archivos/commits:** CHATSY: `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts`, `src/main/ai/retry/*`, `src/main/utils/providerEndpoint.ts`, `src/main/ai/utils/toolSchema.ts`, `src/main/ai/runtime/aiSdk/params/features/toolSchemaCompatibility.ts`, `src/main/ai/utils/responsesSseNormalizer.ts`, `src/shared/ai/providerError.ts`, etc.
- **Evidencia:** `docs/agent-reports/extra/CS-DEV-003_UPSTREAM_ADAPTATION.md` (tabla de adaptación y pruebas: main 20 archivos/1195 passed; shared 193; provider-registry 99; renderer 166; typecheck/build OK), commits CHATSY listados en `evidence/chatsy-commits-above-ancestor.txt`.
- **Beneficio:** Alta compatibilidad con OpenRouter/relays/servidores locales y proveedores copiados; elimina 400/422 evitables y fallos de esquema; base ya probada.
- **Dependencias:** Mantener compatibilidad con SDK/parches actuales; no expandir a U03-06/07 sin tren de dependencias; U03-05 completo requiere parches ~7.8k líneas (fuera).
- **Riesgo:** Bajo (ya integrado); riesgo de deriva si se adoptan SDK/parches upstream sin conciliar los slices locales.
- **Portabilidad:** Sin impacto de datos; pureza de requests; no cambia lockfile por esta unidad.
- **Compatibilidad TASTE/Vault:** Sin impacto; no usa claves ni proveedores propietarios; preserva independencia de proveedores y OpenRouter.
- **Licencia:** Código upstream + adaptaciones propias; sin dependencias nuevas.
- **Esfuerzo:** Ya realizado (0 d adicionales) · **Prioridad:** P0 (preservar) · **Recomendación:** `ALREADY PRESENT`.

### B-02 — Tren de parches SDK/transporte: tool_calls no estándar, replay DeepSeek y cache affinity Codex
- **Subsistema:** B — CHAT · streaming, razonamiento, proveedores.
- **Descripción:** Upstream actualiza/parchea el stack AI SDK para tolerar `tool_calls` no estándar (`#29802`, `68383b660b`, parches provider-utils/openai/openai-compatible/deepseek/groq/xai/mistral/openrouter/ollama), preservar replay de razonamiento DeepSeek en Anthropic/Responses/Chat (`#29744`, `d6b540da93`) y restaurar cache affinity de OpenAI Codex con WebSocket fetch (`#29629`, `8df00446e9`).
- **Estado upstream:** Presente; arrastra cambios coordinados de `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, parches (~15 archivos de parche, miles de líneas) y pruebas aimock.
- **Estado CHATSY:** No adaptado; CHATSY conserva SDK `@anthropic-ai/claude-agent-sdk 0.3.350`, `@ai-sdk/openai 3.0.149`, `@ai-sdk/google 3.0.146`, parches anteriores y el slice U03-05 seguro. `docs/agent-reports/diesel/CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` clasificó U03-06/U03-07/Codex como `DEFER`/rechazo por independencia.
- **Archivos/commits:** upstream `68383b660b`, `d6b540da93`, `8df00446e9` (`src/main/ai/provider/codex.ts`, `codexWebSocket.ts` nuevo, `patches/*`, `AiService.ts`, `buildAgentParams.ts`, `replay/routePolicy.ts`); CHATSY `package.json`, `pnpm-workspace.yaml`, `patches/*`.
- **Evidencia:** `evidence/package-diff-up-vs-chatsy.txt` (bumps AI SDK y nuevos patches `@vercel/ai-sdk-openai-websocket-fetch`); `evidence/upstream-commit-catalog.tsv`; `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` U03-06/U03-07; decisión previa de no actualizar lockfile en P03.
- **Beneficio:** Mejor tolerancia a relays/OpenRouter/Ollama y fidelidad de razonamiento; pero depende de actualización acoplada de SDK/parches.
- **Dependencias:** Tren de dependencias separado (H-06); pruebas aimock/loopback; validación de build portable y lockfile reproducible; no mezclar con UI/portabilidad.
- **Riesgo:** Alto: cambios masivos en parches de proveedores, posible regresión en todos los providers; DeepSeek replay amplía aliases y almacena más estado; Codex WebSocket introduce nueva dependencia/transporte y el upstream usa OAuth/websocket; requiere auditoría de seguridad y pruebas reales simuladas.
- **Portabilidad:** Lockfile/parches atados a versiones exactas; build reproducible y offline install son requisito; no adoptar sin `pnpm install --frozen-lockfile` y build portable.
- **Compatibilidad TASTE/Vault:** Sin cambios de datos TASTE/Vault; el replay ampliado debe respetar redacción/privacidad ya adaptada (U03-03); no guardar tokens/credenciales.
- **Licencia:** Parches y SDKs MIT/Apache (verificar avisos y licencias de nuevas versiones); no incorporar `@cherryinternal/accounts-portal`.
- **Esfuerzo:** L–XL · **Prioridad:** P4 · **Recomendación:** `DEFER` (evaluar como tren de dependencias propio; si Codex no es objetivo, `REJECT` para `8df00446e9`; prioridad a OpenRouter/Ollama).

### B-03 — Refresco selectivo del catálogo de modelos/proveedores
- **Subsistema:** B — CHAT · catálogo de modelos.
- **Descripción:** Upstream añade 10 modelos en `models.json` (incluye `claude-opus-5-6`, `claude-sonnet-5-6`, `gemini-helium`, `k3-2-flash`, `hy4-1-flash`) y 36 entradas en `provider-models.json` (claude-code 2, copilot 2, gateway 2, gemini 1, openrouter 4, qwen-token-plan 23, vertexai 2), más datos locales (`local-models.json`, `local-runtimes.json`, releases Qwen3 ASR/TTS).
- **Estado upstream:** Presente (`07db14c389`, `03f3d58ca5`, `5e630b06a5`, `7bf3ee713d`, `de00286b96` y backports; datos en `packages/provider-registry/data/*`).
- **Estado CHATSY:** Catálogo v2.2.10 + ajustes propios: 70 proveedores (frente a 71 upstream), con `silicon`/`gateway` modificados, `silicon-cn` propio y sin `cherryin`/`qwen-token-plan`; `models.json` 1 047 vs 1 057; `provider-models.json` 2 123 vs 2 100 (59 entradas propias `silicon-cn`). `chatsy:providers:check` valida inventario/OpenRouter/Command Code/OpenCode.
- **Archivos/commits:** upstream `packages/provider-registry/data/models.json`, `provider-models.json`, `providers.json`, `packages/provider-registry/src/providers/{openrouter,gemini,claude-code,anthropic,gateway,vertexai}.ts`; CHATSY `packages/provider-registry/data/*`, `src/providers/silicon*.ts`, `scripts/chatsy/check-providers.mjs`.
- **Evidencia:** `evidence/provider-registry-delta.txt` (delta calculado de JSON); `git diff --stat 31451eff..ef8079 -- packages/provider-registry` (CHATSY personalizó silicon/silicon-cn/provider-models); `chatsy:providers:check` documentado en `docs/chatsy/PROVIDERS_VALIDATION.md`.
- **Beneficio:** Nuevos modelos disponibles para OpenRouter/Gemini/Claude Code/Copilot/Gateway/Vertex sin cambiar código de providers; mejora de paridad de catálogo.
- **Dependencias:** Merge selectivo de datos preservando `silicon-cn`, cambios `silicon`/`gateway`, ausencia/opción de `cherryin`; ejecutar `chatsy:providers:check` y tests provider-registry; no importar `local-models.json`/`local-runtimes.json` si D-02 se difiere.
- **Riesgo:** Bajo-medio: datos de modelos/precios pueden ser incorrectos para CHATSY si se copia sin revisar; no añadir proveedores no aprobados (Qwen Token Plan fuera de este hallazgo); no romper modelos propios de CHATSY ni defaults vacíos; sin red.
- **Portabilidad:** Solo datos empaquetados; no binarios ni rutas; respeta proveedor-agnóstico/OpenRouter.
- **Compatibilidad TASTE/Vault:** Sin impacto; TASTE registry/proveedor usa IDs existentes; no cambiar IDs de proveedores CHATSY.
- **Licencia:** Datos de catálogo upstream; metadatos de modelos de terceros; conservar avisos y someter a `chatsy:artifacts:check`.
- **Esfuerzo:** S–M · **Prioridad:** P2 · **Recomendación:** `ADAPT`.

### B-04 — Nuevo preset de proveedor Qwen Token Plan
- **Subsistema:** B — CHAT · proveedores.
- **Descripción:** Upstream añade el preset `qwen-token-plan` (`de00286b96`; 45 archivos, 290 líneas de provider, 23 provider-models, locales).
- **Estado upstream:** Presente.
- **Estado CHATSY:** Ausente; CHATSY tiene política de proveedor-agnóstico/OpenRouter y no promueve proveedores comerciales nuevos; cuenta con Qwen/QwenCloud existentes.
- **Archivos/commits:** upstream `de00286b96` (`packages/provider-registry/src/providers/qwen-token-plan.ts`, `providers/index.ts`, `provider-models.json`, `providers.json`, locales); CHATSY `packages/provider-registry/src/providers/*`.
- **Evidencia:** `evidence/provider-registry-delta.txt` (`qwen-token-plan` solo upstream); `git show --stat de00286b96`.
- **Beneficio:** Preset opcional para usuarios de Qwen Token Plan; no aporta compatibilidad general ni requerido por OpenRouter/CHATSY HOME.
- **Dependencias:** Decisión de producto sobre catálogo de proveedores comerciales; tests provider-registry; datos/models; posible `chatsy:providers:check` (no exige, pero validar recuento); sin dependencias software.
- **Riesgo:** Bajo técnicamente; riesgo de política/marca y de promoción de proveedor no deseado; no debe alterar defaults de modelos ni activar cuentas/telemetría.
- **Portabilidad:** Solo datos; sin impacto de layout.
- **Compatibilidad TASTE/Vault:** Sin impacto; credenciales del nuevo preset, si se añade, deben pasar por Vault como cualquier proveedor.
- **Licencia:** Datos upstream; marca/denominación Qwen de terceros; conservar avisos.
- **Esfuerzo:** M · **Prioridad:** P4 · **Recomendación:** `DEFER` (opcional y sujeta a aprobación explícita de catálogo).

### B-05 — Paquete CherryIN/Cherry Cloud y cambios comerciales de proveedores
- **Subsistema:** B — CHAT · proveedores/cloud/cuentas.
- **Descripción:** Upstream incluye commits de compresión gzip CherryIN/Cloud (`1a9030d8e2`), onboarding consentido Cherry Cloud/CherryIN (`38c8372ee1`), adopción silenciosa de modelo Cloud (`a8837dd437`), presupuestos de cuentas (`48074d0fcb`), recuperación de token Cloud (`5da44b4d6a`), soporte de proveedor CherryIN copiado (`b8b9b084ab`), y mantiene `@cherryinternal/accounts-portal 0.3.1` en devDependencies.
- **Estado upstream:** Presente en v2.2.12; endpoints/cuentas Cherry.
- **Estado CHATSY:** Rechazado por política: desde v0.1.2 Cherry Cloud/CherryAI deshabilitados con `ModelUnavailableError`, `@cherryinternal/accounts-portal` eliminado, onboarding/login/planes inertes, `ProviderRegistryUpdaterService` desactivado por defecto; `chatsy:artifacts:check` prohíbe tokens `@cherryinternal/accounts-portal`, `cloud.cherryai.com`, `config.cherry-ai.com`, etc.
- **Archivos/commits:** upstream `1a9030d8e2`, `38c8372ee1`, `a8837dd437`, `48074d0fcb`, `5da44b4d6a`, `b8b9b084ab`; CHATSY `docs/chatsy/IDENTITY.md`, `PROVIDERS_VALIDATION.md`, `scripts/chatsy/check-chatsy-artifacts.mjs` (`FORBIDDEN_TOKENS`), `src/main/services/cherryCloud*`, tests `cherryCloudIsolation.test.ts`.
- **Evidencia:** `evidence/package-diff-up-vs-chatsy.txt` (`@cherryinternal/accounts-portal` solo upstream); `scripts/chatsy/check-chatsy-artifacts.mjs`; `docs/chatsy/PROVIDERS_VALIDATION.md`; baseline `CS-DEV` sin Cherry Cloud.
- **Beneficio:** Ninguno para CHATSY; contradicen `provider-agnostic`, independencia y ausencia de dependencia CherryIN/Flash/Cloud.
- **Dependencias:** N/A (política).
- **Riesgo:** Alto si se importan: reintroducen paquete privado, red/telemetría, cuentas y defaults no deseados; rompen build reproducible y checks de artefactos.
- **Portabilidad:** `@cherryinternal/accounts-portal` privado no instalable offline/reproducible; endpoints externos violan independencia.
- **Compatibilidad TASTE/Vault:** Rechazo protege Vault/TASTE de dependencias cloud; TASTE sync cloud propias siguen deshabilitadas.
- **Licencia:** Componentes propietarios/internos Cherry no redistribuibles.
- **Esfuerzo:** 0 (excluido) · **Prioridad:** P0 · **Recomendación:** `REJECT`.

### B-06 — Escape de API keys compuestas en Web Search
- **Subsistema:** B — CHAT · búsqueda web/seguridad de configuración.
- **Descripción:** Corrige corrupción de tokens al unir varias API keys de búsqueda usando `joinApiKeyString` (escape correcto de caracteres), evitando credenciales mal formadas o expuestas en logs/requests.
- **Estado upstream:** Presente (`a740918aa8`, 2 archivos + tests).
- **Estado CHATSY:** No adaptado; `WebSearchProviderSetting.tsx` de v2.2.10 sin el fix.
- **Archivos/commits:** upstream `a740918aa8` (`src/renderer/pages/settings/WebSearchSettings/components/WebSearchProviderSetting.tsx` y test); CHATSY mismo componente de settings.
- **Evidencia:** `git show --stat a740918aa8`; ausencia del helper en CHATSY; catálogo upstream.
- **Beneficio:** Evita corrupción de credenciales de búsqueda (riesgo de fallos y de fuga parcial); fix pequeño y aislado.
- **Dependencias:** Ninguna; tests focalizados; preservar i18n es-MX (posible clave nueva menor).
- **Riesgo:** Muy bajo; solo renderer de ajustes; no cambia formato de almacenamiento Vault/preference salvo el string guardado correctamente.
- **Portabilidad:** Sin impacto; no añade red/deps.
- **Compatibilidad TASTE/Vault:** Las API keys viven en el flujo de preferencias/secretos de proveedores CHATSY; no debe eludir el Vault; fix no cambia almacenamiento.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** XS · **Prioridad:** P1 · **Recomendación:** `ADOPT`.

### B-07 — Búsqueda: snippets Unicode, autolinks de email y rendimiento
- **Subsistema:** B — CHAT · búsqueda de mensajes.
- **Descripción:** Preserva pares sustitutos/emoji en snippets (`3625b7d953`), quita `<...>` de autolinks de email solo cuando la query está entre corchetes (`f53c9b5716`) y dimensiona el primer chunk de búsqueda a la página solicitada (`d112a927bb`, 2 archivos).
- **Estado upstream:** Presente en v2.2.12.
- **Estado CHATSY:** No adaptado; conserva `src/main/utils/searchSnippet.ts`, `ftsSearch` y búsqueda de v2.2.10.
- **Archivos/commits:** upstream `3625b7d953`, `f53c9b5716`, `d112a927bb` (`src/main/utils/searchSnippet.ts`, `src/main/data/services/utils/ftsSearch.ts`, tests); CHATSY mismos módulos.
- **Evidencia:** `git show --stat` de los tres; `evidence/upstream-commit-catalog.tsv`; ausencia de los fixes en CHATSY (`searchSnippet.ts` 21 líneas de diferencia frente a upstream).
- **Beneficio:** Resultados de búsqueda correctos con emoji/CJK y emails; menos latencia en búsquedas de chat.
- **Dependencias:** Ninguna de software; tests de búsqueda; no requiere migración.
- **Riesgo:** Bajo; puro procesamiento de texto/consulta; validar queries con corchetes y snippets existentes; sin cambios de esquema.
- **Portabilidad:** Sin impacto; sin deps.
- **Compatibilidad TASTE/Vault:** Sin impacto; TASTE no indexa historial en esta capa.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** S · **Prioridad:** P2 · **Recomendación:** `ADOPT`.

### B-08 — Correcciones pequeñas de esquema/tool, MCP tasks, cron y facturación
- **Subsistema:** B — CHAT · tools/MCP/contabilidad.
- **Descripción:** Maneja `$id`/`id` de recursos Gemini malformados sin abortar el turno (`467d5abb6a`); evita wakeups espurios de tareas MCP auto-resueltas (`8a4e7f16f9`); rechaza argumentos de herramienta desconocidos antes de guardar jobs cron (`f8587d2cac`); ajusta liquidación de cache-write/tier/image rates en `providerBilling` (`8077c1321d`).
- **Estado upstream:** Presente; archivos `src/main/ai/utils/toolSchema.ts` + `toolSchemaCompatibility.ts`, `src/main/ai/mcp/tasks/*`, `cherryAutonomyTools.ts`, `src/shared/utils/providerBilling.ts`.
- **Estado CHATSY:** No adaptado (residual de U03-02: `hasSchemaResourceId` sin `try/catch`; MCP tasks/cron/billing v2.2.10). `src/shared/utils/providerBilling.ts`, `cherryAutonomyTools.ts`, `McpTaskService.ts` existen en ambos.
- **Archivos/commits:** upstream `467d5abb6a`, `8a4e7f16f9`, `f8587d2cac`, `8077c1321d`; CHATSY `src/main/ai/utils/toolSchema.ts`, `src/main/ai/runtime/aiSdk/params/features/toolSchemaCompatibility.ts`, `src/main/ai/mcp/tasks/*`, `src/main/ai/mcp/servers/cherryAutonomyTools.ts`, `src/shared/utils/providerBilling.ts`.
- **Evidencia:** `git show 467d5abb6a -- src/main/ai/utils/toolSchema.ts`; grep CHATSY `hasSchemaResourceId` sin `try/catch`; `git diff --stat ef8079..947ccd` de billing/search/OpenClaw/etc.; existencia de archivos en ambos.
- **Beneficio:** Evita que un esquema Gemini malformado rompa todo el turno; elimina despertares/errores de cron/MCP y corrige cobros/estimaciones de tokens; bajo riesgo y alto retorno.
- **Dependencias:** `467d5abb6a` complementa `U03-02` ya adaptado (`6cb02b0847`); revisar interacción con tests U03-02 existentes; `f8587d2cac` puede necesitar adaptación si CHATSY cambió tools de autonomía; sin deps nuevas.
- **Riesgo:** Bajo-medio: validación de argumentos cron más estricta puede rechazar jobs existentes inválidos (deseado); billing afecta estimaciones mostradas; probar matrices.
- **Portabilidad:** Sin impacto de datos; sin deps.
- **Compatibilidad TASTE/Vault:** Sin impacto; TASTE no depende de estas rutas; no cambia almacenamiento de credenciales.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** S–M · **Prioridad:** P2 · **Recomendación:** `ADAPT`.

### B-09 — UX de selección de modelo y ajustes de proveedores
- **Subsistema:** B — CHAT · selector de modelos, proveedores, paintings.
- **Descripción:** Bloquea envíos con modelos que no soportan chat (`07f99c17a7`), permite reordenar modelos fijados (`e1c23e1539`), mantiene fijados en la lista y scroll (`db445c9f93`), corrige estrella amarilla (`2fe97ac506`), quita icono de búsqueda web por fila (`0606b2944b`), muestra proveedores como filas independientes en Model Services (`0a40a543fb`) y ajusta entrada de prompt/tamaño en paintings (`970e5c606a`).
- **Estado upstream:** Presente (`07f99c17a7`, `e1c23e1539`, `db445c9f93`, `2fe97ac506`, `0606b2944b`, `0a40a543fb`, `970e5c606a`).
- **Estado CHATSY:** Ausente; CHATSY tiene `ModelSelector`/`ProviderList` con priorización propia de CHATSY HOME/Command Code/OpenCode/proveedores locales y `ChatPreferenceSections`/paintings propios; `0a40a543fb` había sido diferido en evaluación DIESEL (filas planas cambian UI, no aislamiento).
- **Archivos/commits:** upstream `src/renderer/components/ModelSelector/*`, `ProviderSettings/ProviderList/*`, `Paintings` (`970e5c606a`); CHATSY mismos con cambios propios en `ProviderList` (priorización v0.1.1) y `locales`.
- **Evidencia:** `git show --stat` de cada commit; `docs/chatsy/PROVIDERS_VALIDATION.md` (priorización CHATSY en ProviderList); `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` (0a40 diferido).
- **Beneficio:** Evita envíos fallidos con modelos de imagen/embedding; mejor gestión de fijados; filas de proveedor más claras; UX percibida.
- **Dependencias:** `07f99c17a7` requiere adaptar a canales/composer CHATSY y i18n; `0a40a543fb` debe preservar orden/visibilidad CHATSY (no aplicar literal); `970e5c606a` aislado; tests renderer.
- **Riesgo:** Bajo-medio: cambios amplios de UI; `0a40` puede romper priorización CHATSY/visibilidad de CHATSY HOME; `07f99` requiere validar modelos de imagen/embedding/razonamiento y no bloquear modelos personalizados OpenAI-compatible sin metadatos.
- **Portabilidad:** Sin impacto de datos; solo preferencias de UI si se añaden; no deps.
- **Compatibilidad TASTE/Vault:** Sin impacto.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** M · **Prioridad:** P3 · **Recomendación:** `ADAPT` (aplicar `07f99`, pins y fixes pequeños primero; `0a40` como defer si exige rediseño de ProviderList CHATSY).

### B-10 — Orden de mensajes de sesión de agente e índice `pos` (#29978)
- **Subsistema:** B — CHAT / E — WORK · historial, fork/import, DB.
- **Descripción:** Backport `#29978` (`679f23f717`) añade índice `agent_session_message(session_id,pos)`, ordena y consolida mensajes de sesión (`AgentSessionContextService`, `AgentSessionMessageService`, `agentSessionMessageTree.ts`, `AgentSessionForkService`, `importedSessionHistory.ts`), evita duplicar el primer mensaje de usuario en handoff/de layout, estabiliza tarjeta de provisioning y centra imagen de preview (parte G-02).
- **Estado upstream:** Presente en v2.2.12 (backport masivo: 27 archivos, +11 343/–237; snapshot 0066 de 9 553 líneas).
- **Estado CHATSY:** Ausente; head de migraciones `0064_agent_session_completed_at.sql`; `AgentSessionMessageService`/`AgentSessionContextService` con adaptaciones previas CS-DEV-002A (aislamiento de sesiones/proyectos) y CS-DEV-002B (compactación/estados); no tiene `pos` index ni `agentSessionMessageTree.ts`.
- **Archivos/commits:** upstream `679f23f717` (`migrations/sqlite-drizzle/0066_agent_session_message_pos_index.sql`, `meta/0066_snapshot.json`, `_journal.json`, `src/main/data/services/AgentSession*`, `agentSessionMessageTree.ts` nuevo, `importedSessionHistory.ts`, `MessageUserLayout.tsx`, `WorkspaceProvisioningCard.tsx`); CHATSY equivalentes sin migración nueva y con CS-DEV-002A/B.
- **Evidencia:** `git show --stat 679f23f717`; `evidence/schema-build-delta.txt` (0066 ausente en CHATSY); `evidence/chatsy-commits-above-ancestor.txt` (CS-DEV-002A/B).
- **Beneficio:** Historial de sesiones de agente consistente en fork/import/handoff; índice mejora consultas por `(session_id,pos)` en sesiones largas; corrige duplicación visual del primer mensaje.
- **Dependencias:** **Migración**: renumerar a la secuencia CHATSY (próxima 0065 si solo se adopta esto), regenerar snapshot/journal, probar migración sintética v0.4.1→nueva y rollback/backup; reconciliar con CS-DEV-002A/B; parte `file-preview` es G-02; revisar que `workspaceProvisioningCard` no pise branding/i18n CHATSY.
- **Riesgo:** Medio-alto: reescritura de servicios de mensajes/fork/import (960 líneas en `AgentSessionMessageService`), migración SQL; riesgo de pérdida de orden/historial si se aplica sin pruebas de datos; snapshot enorme (9.5k líneas) propenso a conflictos; no aplicar por cherry-pick ciego.
- **Portabilidad:** Afecta `chatsy-data/profile/cherrystudio.sqlite`; requiere backup/restore y migración versionada; no cambia layout portable; sin red.
- **Compatibilidad TASTE/Vault:** Vault no interviene; TASTE no usa estas tablas, pero el historial de conversación puede contener referencias TASTE; conservar redacción/privacidad y no exponer datos TASTE en logs.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** M–L · **Prioridad:** P2 (con gate de migración) · **Recomendación:** `ADAPT`.

---

## C. TASTE

### C-01 — TASTE Engine: preferencias, memoria personal, sellado y autorización (CS-TASTE-002-A1)
- **Subsistema:** C — TASTE.
- **Descripción:** Motor CHATSY de preferencias explícitas versionadas y memoria personal (`personal_fact`, `project_context`, `workflow`, `user_instruction`) con alcance global/proyecto/asistente/agente/tarea, historial, tombstones, resolución determinista bilingüe, presupuesto de tokens, compilación `<user_taste>/<user_memory>/<memory_operation_result>`, autorización granular y ambigüedad (CS-TASTE-002-A1), purga de revisiones históricas y cifrado por registro.
- **Estado upstream:** Inexistente. Upstream v2.2.12 no tiene equivalente TASTE; su memoria se limita a archivos de agente (`SOUL.md`, `USER.md`, `FACT.md`, `JOURNAL.jsonl`), MCP `agent-memory` y prompt de perfil.
- **Estado CHATSY:** Implementado e integrado en `ef8079` (`src/main/features/taste/**`, 39 archivos versionados + tests; flags `taste.engine.enabled`, `taste.learning.enabled`, `taste.memory.autolearn.enabled` con default `false` en `preferenceSchemas.ts:1242-1244`; CS-TASTE-002-A1 reporta 173/173 tests, typecheck/build OK y smoke 6/6; 24 archivos/173 tests PASS). Store `chatsy-data/profile/taste/taste.store.json` (version 2/3) sellado con AES-256-GCM y TSK envuelta con DEK del Credential Vault (`vaultKeyProvider`, `vaultPort`, `credentialVaultPort`).
- **Archivos/commits:** CHATSY `src/main/features/taste/**`, `src/shared/data/types/taste.ts`, `src/shared/data/preference/preferenceSchemas.ts`, `src/main/ai/tools/adapters/aiSdk/builtin/TasteMemoryTool.ts`, `src/main/ai/runtime/aiSdk/params/{assembleSystemPrompt,buildAgentParams}.ts`, `src/main/ai/agents/prompt/buildAgentPrompt.ts`, `src/main/ai/runtime/piDurable/durablePrompt.ts`, `docs/agent-reports/extra/CS-TASTE-002_A1_CORRECTION_REPORT.md`; commits `6006dd9a7c`, `a67be7baea`, `775d10c5b6`, `ef8079ed47`, previos `CS-TASTE-001`.
- **Evidencia:** `docs/agent-reports/extra/CS-TASTE-002-A1_CORRECTION_REPORT.md`; `docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md`; `docs/chatsy/TASTE_ENGINE_SECURITY.md`; `grep` de flags/default false y puntos de integración TASTE.
- **Beneficio:** Preferencias y memoria personales propiedad del usuario, portables, cifradas y auditables; diferenciador CHATSY; no depende de modelo/proveedor/cloud.
- **Dependencias:** Credential Vault desbloqueado; preferencias generadas; integración prompt Chat y Work; tests TASTE/gating; cualquier cambio en prompt/agents upstream debe preservar inyección TASTE y dedupe.
- **Riesgo:** No sustituir ni simplificar con memoria upstream; cambios ciegos de upstream en `promptContext.ts`/`buildAgentPrompt.ts`/`durablePrompt.ts` (p. ej. #28717) pueden romper dedupe o el orden de bloques; no habilitar autolearn/sync por defecto.
- **Portabilidad:** Datos en `chatsy-data/profile/taste`; export/import sobres cifrados; backup/rollback del updater cubre `chatsy-data`; sin red por defecto.
- **Compatibilidad TASTE/Vault:** Total: es el componente canónico; clave derivada del Vault, fail-closed `TASTE_LOCKED`/`TASTE_DISABLED`; no tocar `getDekOrThrow`/formato del Vault al integrar upstream.
- **Licencia:** Código propio CHATSY (AGPL-3.0-or-later); sin dependencias nuevas ni código CherryHQ.
- **Esfuerzo:** Ya implementado (0 d; mantenimiento) · **Prioridad:** P0 · **Recomendación:** `KEEP OURS`.

### C-02 — Coexistencia con memoria upstream (agentes/MCP) y puntos de prompt
- **Subsistema:** C — TASTE / E — WORK · memoria de agente y prompts.
- **Descripción:** Upstream conserva memoria por agente (`SOUL.md`, `USER.md`, `memory/FACT.md`, `JOURNAL.jsonl`, MCP `agent-memory`, workspace server) y en v2.2.12 la reorganiza bajo plugins integrados (`#28717`: `MEMORY_TOOL_NAME` desde `plugins/builtin/workspace/plugin`, `promptContext` reescrito, `bootstrap` con `configTool`/rutas absolutas y `memoryAvailable`), además de honrar opt-outs de memoria (`#29589` `fd40ffb84c`). CHATSY ya tiene TASTE que deduplica líneas de perfil/memoria y no copia `agent-memory`.
- **Estado upstream:** Presente y modificado en v2.2.12 (`12e8e56095`, `fd40ffb84c`, cambios en `promptContext.ts`, `bootstrap.ts`, `agentMemory.ts`; 3 archivos de memoria con diff neto ~50/61 líneas frente a CHATSY).
- **Estado CHATSY:** Presente en base v2.2.10 (`agentMemory.ts`, `agentMemoryFileLock.ts`, `agentDataDirectory.ts`, `bootstrap.ts`, `promptContext.ts`, `durablePrompt.ts`, `TasteMemoryTool.ts`) con integración TASTE en `promptContext`/`durablePrompt`/`buildAgentPrompt` y dedupe de `USER.md`/`FACT.md`; CS-WORK-003 separa instrucciones globales Pi. Los archivos de memoria upstream aún no están reescritos a plugins en CHATSY.
- **Archivos/commits:** upstream `12e8e56095` (`promptContext.ts`, `bootstrap.ts`, `agentMemory.ts`, `src/main/services/plugins/builtin/*`), `fd40ffb84c` (opt-outs en workspace/MCP discovery/guidance); CHATSY `src/main/ai/mcp/servers/agentMemory.ts`, `src/main/ai/agents/prompt/promptContext.ts`, `src/main/ai/runtime/piDurable/durablePrompt.ts`, `src/main/features/taste/context/tasteMemoryCompiler.ts`, `src/main/features/taste/memory/*`.
- **Evidencia:** diff CHATSY↔v2.2.12 de `bootstrap.ts`/`promptContext.ts`/`agentMemory.ts`; `CS-TASTE-002_MEMORY_ARCHITECTURE.md` §1.8 (dedupe y no duplicación); `docs/agent-reports/extra/CS-DEV-002B_WORK_RUNTIME_RESILIENCE.md` (§5 CS-WORK-003).
- **Beneficio:** Mantener memoria de agente útil (identidad, proyecto, hechos) sin duplicar TASTE ni perder opt-outs; preparar integración futura de plugins.
- **Dependencias:** Cualquier adopción de F-01 debe adaptar `promptContext.ts`/`bootstrap.ts`/`agentMemory.ts` y mover `MEMORY_TOOL_NAME` preservando TASTE; si no se adopta F-01, no hay cambio upstream necesario salvo valorar `fd40ffb84c` (opt-out) en el workspace actual.
- **Riesgo:** Medio si se aplica upstream literal: `bootstrap` añade rutas absolutas al prompt (privacidad/portabilidad), cambia default `mcp__cherry-tools__config` a `mcp__workspace__config` (rompe referencias/CHATSY tools), y `promptContext` asume plugins; puede duplicar TASTE o romper CS-WORK-003.
- **Portabilidad:** Rutas absolutas en bootstrap ya existen en base; no añadir rutas fuera de `chatsy-data`; los prompts no deben guardar rutas de usuario en logs.
- **Compatibilidad TASTE/Vault:** Crítica: preservar orden y dedupe TASTE; no escribir gustos en `FACT.md`/`memory.json`; memoria MCP sigue siendo conocimiento de agente separado; Vault no interviene.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** S (opt-out aislado) / M (si F-01) · **Prioridad:** P3 (condicionado a F-01) · **Recomendación:** `KEEP OURS` (adaptar solo si se adopta F-01; valorar `fd40ffb84c` como `ADAPT` independiente).

### C-03 — Frontera TASTE sync/cloud y portabilidad cifrada
- **Subsistema:** C — TASTE · sincronización/portabilidad.
- **Descripción:** TASTE define sincronización opcional con Drive/OneDrive y export/import `.chatsy-taste` cifrado; en la implementación actual `syncDrive`/`syncOneDrive`, clínica, autoactivación y performance están fijados a `false`, nube desactivada por defecto y la exportación incluye preferencias/memorias/tombstones con anti-reactivación.
- **Estado upstream:** No existe equivalente; los mecanismos de backup/export de Cherry son otros y Cherry Cloud/Drive no son compatibles ni deseados para TASTE.
- **Estado CHATSY:** Implementado/documentado (arquitectura TASTE; `TasteStore` v2/v3, envelope v2, tombstones, keybox, TSK/DEK Vault; tests de store/export/import). Sin cloud activado.
- **Archivos/commits:** CHATSY `src/main/features/taste/store/tasteStore.ts`, `src/shared/data/types/taste.ts`, `docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md`, `docs/chatsy/TASTE_SYNC_PROTOCOL.md`, `docs/agent-reports/extra/CS-TASTE-002_MEMORY_ARCHITECTURE.md` (§2.3); commits `6006dd9a7c`, `a67be7baea`, `775d10c5b6`.
- **Evidencia:** `docs/chatsy/TASTE_SYNC_PROTOCOL.md`; `tasteMemoryStore.test.ts` (mencionado en reporte A1); flags TASTE `syncDrive/syncOneDrive` falsos en `tasteRuntime.ts` (verificado por `getTasteRuntimeFlags`); `CS-TASTE-002_MEMORY_ARCHITECTURE.md` §2.3.
- **Beneficio:** Portabilidad y privacidad del dato personal; interoperabilidad futura entre dispositivos sin exponer conversaciones/credenciales.
- **Dependencias:** Vault/keybox; no mezclar con Cherry Cloud/telemetría; cualquier nueva feature de sync requiere autorización explícita y no debe habilitar nube por defecto.
- **Riesgo:** Si se importan mecanismos de backup/cloud upstream sin aislamiento, se podría filtrar TASTE o romper el formato; no tocar envelope v2/tombstones al fusionar cambios de backup/updater.
- **Portabilidad:** Export/import y backup dentro de `chatsy-data`; sin rutas absolutas; no sincroniza automáticamente.
- **Compatibilidad TASTE/Vault:** Total: depende del DEK del Vault y de keybox; mantener fail-closed y no incluir claves privadas/DEK en logs/export.
- **Licencia:** Código propio/Taste Space; sin deps nuevas; sync futuro usaría APIs OAuth con credenciales en Vault (no ahora).
- **Esfuerzo:** 0 (preservar) · **Prioridad:** P0 · **Recomendación:** `KEEP OURS`.

### C-04 — Integración TASTE con registros de uso y exportación de usage
- **Subsistema:** C — TASTE / E — WORK · telemetría local de uso.
- **Descripción:** TASTE reutiliza `ai_usage_record` para observaciones objetivas de rendimiento (tokens/coste/tiempo/proveedor/modelo declarados) sin duplicar datos; upstream `#29187` unifica usage de agentes locales, mueve la entrada a Settings y añade exportación a hoja de cálculo (E-05).
- **Estado upstream:** Presente (`bfd2ec9c8a`; nuevos `UsageExportMenu.tsx`, `usageExport.ts`, `LocalAgentUsage`, cambios `AiUsageRecordService`/`file.ts`/`FileSaveStreamService`).
- **Estado CHATSY:** `ai_usage_record` y `AiUsageRecordService` presentes; `UsageSettings` base sin exportación nueva; TASTE performance está deshabilitado (flag), sin consumidor activo de performance. Cualquier cambio de schema/usage upstream debe preservar columnas/registros CHATSY.
- **Archivos/commits:** upstream `bfd2ec9c8a` (68 archivos); CHATSY `src/main/data/db/schemas/aiUsageRecord.ts`, `src/main/data/services/AiUsageRecordService.ts`, `src/renderer/pages/settings/UsageSettings/*`, `src/main/features/taste` (referencia a `ai_usage_record` en arquitectura).
- **Evidencia:** `git show --stat bfd2ec9c8a`; `docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md` §4 (relación `ai_usage_record`); `evidence/upstream-commit-catalog.tsv`.
- **Beneficio:** Mantener futura memoria de rendimiento TASTE alimentada por observaciones locales confiables; exportación de usage útil al propietario.
- **Dependencias:** Si se adopta E-05, mapear campos nuevos de usage local de agentes a `ai_usage_record` sin romper los consumidores TASTE; tests de migración si cambia schema (no parece migración en #29187, pero validar).
- **Riesgo:** Bajo-medio: mover entrada/UI y unificar usage puede alterar cálculos existentes; no enviar datos a cloud; no incluir tokens/contenido sensible en export por defecto.
- **Portabilidad:** Export local (archivo) sin red; datos siguen en SQLite de `chatsy-data`.
- **Compatibilidad TASTE/Vault:** Preservar estructura de `ai_usage_record` y no exponer credenciales; si TASTE performance se habilita en el futuro, debe seguir sin sync de evidencia literal.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** XS–S (revisión de compatibilidad; se implementa con E-05) · **Prioridad:** P3 · **Recomendación:** `ADAPT`.

---

## D. LOCAL AI

### D-01 — Watchdog de inactividad por intento de descarga (U04-01)
- **Subsistema:** D — LOCAL AI · adquisición de modelos.
- **Descripción:** Un espejo que acepta conexión y deja de enviar headers/body bloquea para siempre el fallback; el fix añade `createAttemptWatchdog`, timeout de inactividad de 30 s por intento, cancelación/limpieza y mapeo acotado a `ERR_TIMED_OUT` (`584d92beef`).
- **Estado upstream:** Presente en v2.2.12.
- **Estado CHATSY:** Adaptado e integrado: `CS-DEV-004` U04-01, commit `28063ecb1ad4c70200a4aeda3eed652b13771f7d`, aplicado sobre `downloadEngine.ts` con 3 pruebas locales de aceptación (38 tests de adquisición y 142 de regresión local model según reporte).
- **Archivos/commits:** upstream `584d92beef` (`src/main/ai/localModel/acquisition/downloadEngine.ts`, `downloadEngine.test.ts`, `regionalDownload.test.ts`); CHATSY `src/main/ai/localModel/acquisition/downloadEngine.ts` + tests; `docs/agent-reports/extra/CS-DEV-004_UPSTREAM_ADAPTATION.md` y `CS-DEV-004_LOCAL_AI_WATCHDOG.md`.
- **Evidencia:** `docs/agent-reports/extra/CS-DEV-004_UPSTREAM_ADAPTATION.md` (aplicación limpia `git apply --check`, pruebas 3 archivos/38 passed, regresión 11 archivos/142 passed, typecheck/build OK); `evidence/chatsy-commits-above-ancestor.txt` (`28063ecb1a`).
- **Beneficio:** Evita descargas colgadas y permite fallback entre espejos; independiente de GPU/GGUF/CHATSY HOME.
- **Dependencias:** Ninguna nueva; mantiene contrato de verificación/atomicidad; no confundir con proceso llama-server.
- **Riesgo:** Bajo (ya integrado); no ampliar a pila gestionada sin evaluación separada.
- **Portabilidad:** Solo timers/AbortSignal; sin rutas ni binarios nuevos; no amplía huella.
- **Compatibilidad TASTE/Vault:** Sin impacto.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** Ya realizado (0 d) · **Prioridad:** P0 · **Recomendación:** `ALREADY PRESENT`.

### D-02 — Pila gestionada de chat local GGUF/MLX/Ryzen y biblioteca de modelos
- **Subsistema:** D — LOCAL AI · chat local gestionado.
- **Descripción:** Upstream añade chat local gestionado: catálogo GGUF/MLX/Ryzen con recomendaciones por hardware/NPU, descargas reanudables con speed probing, `llama-server`/MLX/Ryzen Hybrid Bridge, UI de biblioteca Local Models, selección de contexto/quantización, residencia de modelo y `selectableEfforts`/thinking toggle; hotfixes de hardening (`70feee346a`), backports y fixes de recomendaciones/UI.
- **Estado upstream:** Presente en v2.2.12 (`e9506bde77` 267 archivos; `70feee346a`; `8d3ced8d9d`; `636418f98d`; `d056de3eca`; `6a83bf5894`; `13f23f6a35`; `887ca50bcc`; `60e43b9b73`; `b51a663a59`; etc.). Arquitectura aún propuesta en notas upstream; binarios/runtimes se descargan on-demand (no empaquetados); `d056` retira `node-llama-cpp` y deja `llama-server` para GGUF estándar.
- **Estado CHATSY:** Ausente. CHATSY solo gestiona modelos auxiliares ASR/TTS/OCR/embedding (`src/main/ai/localModel/{acquisition,capabilities/{asr,embedding,ocr,tts},catalog,installation,runtime}`); no hay `engines/` ni `capabilities/llm`, ni `feature.llm.models`/`feature.llama_server.binary`/`feature.ffmpeg.binary` en pathRegistry; `package.json` CHATSY usa `@cherrystudio/mlx-asr/tts` desde forks GitHub CherryHQ y no `@mlx-node/*` npm.
- **Archivos/commits:** upstream `e9506bde77`, `70feee346a`, `8d3ced8d9d`, `636418f98d`, `d056de3eca`, `6a83bf5894`, `13f23f6a35`, `887ca50bcc`, `60e43b9b73`, `b51a663a59` (`src/main/ai/localModel/{engines,capabilities/llm,installation/*}`, `packages/provider-registry/src/local-models`, `hardware-profiles`, `src/renderer/pages/settings/DependenciesSettings/LocalModelsSection.tsx`, `LocalModelSettingsDrawer.tsx`, `useLocalModel*`); CHATSY `src/main/ai/localModel/*`, `docs/agent-reports/extra/CS-DEV-004_UPSTREAM_ADAPTATION.md` (U04-02/03/04 `DEFER`).
- **Evidencia:** `evidence/local-ai-summary.txt`; `evidence/package-diff-up-vs-chatsy.txt`; `upstream-reference/docs/dev/references/ai/local-models.md`; `git show --stat e9506bde77`; `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` U04-02/03/04 (DEFER a CHATSY HOME).
- **Beneficio:** Chat local sin Ollama/LM Studio, con recomendaciones de hardware y descargas reanudables; valor estratégico para CHATSY HOME/LOCAL AI, no para paridad inmediata.
- **Dependencias:** Nuevos binarios/runtimes (llama-server, ffmpeg/mmproj, CUDA/Vulkan/Metal, MLX/Ryzen bridge de terceros), `@mlx-node/*` npm, nuevas rutas `pathRegistry`, nueva UI y proveedor `localLlm`, migraciones/estado local, `packages:build`/`build:agent-runtimes`, hardware real para validación; prior decisión `DEFER` U04-02/U04-03/U04-04.
- **Riesgo:** Alto: complejidad de procesos nativos/residentes, abort/cleanup, GPU/VRAM, crash/restart, seguridad de descargas/binarios, tamaño en USB y matriz de hardware no validada (incluido Ryzen bridge de terceros sin licencia/hardware verificado en esta auditoría); no sustituir LOCAL AI actual ni Ollama/LM Studio.
- **Portabilidad:** Si se adopta: descargas bajo `appUserDataRuntime`/`appUserDataToolchain` (en CHATSY quedarían dentro de `chatsy-data/profile`), consumo de disco/red y dependencia de hardware; faltan claves path y pruebas de reubicación USB/cambio de letra; `@mlx-node/*` cambia lockfile/forks; no empaquetar binarios en ZIP; validar Windows x64/Linux objetivo antes.
- **Compatibilidad TASTE/Vault:** Sin impacto directo en TASTE/Vault; no debe usar credenciales cloud; modelos locales no deben activar proveedores Cherry; el proveedor local debe respetar Vault para endpoints con auth.
- **Licencia:** llama.cpp (MIT) y paquetes `@mlx-node/*`/Ryzen Hybrid Bridge son de terceros; **licencia del bridge Ryzen no verificada en esta auditoría**; auditar avisos/licencias y sumar `THIRD_PARTY_NOTICES` si se adopta. No redistribuir binarios sin cumplimiento.
- **Esfuerzo:** XL · **Prioridad:** P4 · **Recomendación:** `DEFER` (evaluación separada CHATSY HOME con hardware real; no importar en bloque).

### D-03 — Planificador de memoria/contexto/cuantización y perfiles de hardware
- **Subsistema:** D — LOCAL AI · planner de recursos.
- **Descripción:** Upstream estima VRAM/RAM, overhead de contexto/slots/KV, offload parcial, cuantizaciones y ranking de hardware (NVIDIA/AMD/Intel/Apple), con perfiles y detección de NPU; incluye advertencias de contexto/CPU.
- **Estado upstream:** Presente en la pila D-02 (`capabilities/llm/{hardware,memoryFit,recommendations,chatSettings,protocol}.ts`, `acquisition/{gpuHardware,llamaAcceleration,npuDetection}.ts`, `packages/provider-registry/src/hardware-profiles/*`).
- **Estado CHATSY:** Ausente (no existe planificador LLM; solo modelos auxiliares ASR/TTS/OCR/embedding con presupuestos simples). No hay perfil para RTX 5060 Ti 16 GB/Radeon 780M/Z1 Extreme en el catálogo upstream; no medir hardware real aquí.
- **Archivos/commits:** upstream `e9506bde77`, `636418f98d`, `60e43b9b73`, `13f23f6a35`, `60e43b9b73` (recomendaciones); archivos citados; CHATSY `src/main/ai/localModel/capabilities/*` (sin llm).
- **Evidencia:** `upstream-reference/docs/dev/references/ai/local-models.md` (secciones hardware/memory/ryzen); `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` U04-03 (`DEFER`, constantes KV limitadas, sin memoria real medida); `evidence/local-ai-summary.txt`.
- **Beneficio:** Asesoría de cuantización/contexto para LOCAL AI/HOME; evita recomendar solo por tamaño de archivo.
- **Dependencias:** D-02/catálogo de modelos/hardware; ideal extraer funciones puras con puertos propios y pruebas; no acoplar a `LocalModelService` de Studio; validación real de VRAM/NPU.
- **Riesgo:** Medio: estimaciones pueden prometer más de lo que cabe; hardware no detectado/NPU falsos positivos; no usar como promesa de rendimiento; depende de binarios/plataformas.
- **Portabilidad:** Lógica pura sin impacto por sí sola; si se integra con D-02 hereda el impacto de rutas/binarios/disco; perfiles por plataforma requieren pruebas Windows/Linux/macOS.
- **Compatibilidad TASTE/Vault:** Sin impacto.
- **Licencia:** Código upstream del proyecto; datos de hardware/modelos de terceros; sin deps nuevas si se aísla.
- **Esfuerzo:** M · **Prioridad:** P4 · **Recomendación:** `DEFER`.

### D-04 — Impacto de runtimes/dependencias/rutas de LOCAL AI gestionada
- **Subsistema:** D — LOCAL AI · dependencias, runtime y portabilidad.
- **Descripción:** La pila D-02 añade/actualiza dependencias y artefactos: `@mlx-node/{asr,core,tts} 0.0.38` en npm (sustituye forks `@cherrystudio/mlx-*` de GitHub), overrides para no empaquetar cores de plataforma, `packages/provider-registry` con `local-models.json`/`local-runtimes.json` y releases Qwen3 ASR/TTS, claves `feature.llm.models`, `feature.llama_server.binary`, `feature.ffmpeg.binary`; los runtimes se descargan on-demand (artefactos tarball/npm/bridge).
- **Estado upstream:** Presente en v2.2.12; electron-builder excluye binarios nativos (onnxruntime/sherpa/etc.) y los descarga al primer uso (ya en base CHATSY para auxiliares); `pnpm-workspace` upstream añade overrides `@mlx-node/core>*`.
- **Estado CHATSY:** CHATSY conserva `@cherrystudio/mlx-asr`/`@cherrystudio/mlx-tts` con pins a commits GitHub de CherryHQ; no incluye `@mlx-node/*`, ni `local-models.json`/`local-runtimes.json`, ni las nuevas path keys; `scripts/chatsy/check-chatsy-artifacts.mjs` prohíbe URLs GitHub CherryHQ crudas (`raw.githubusercontent.com/CherryHQ`, etc.) y empaqueta avisos/licencias.
- **Archivos/commits:** upstream `e9506bde77`, `8d3ced8d9d`, `636418f98d`, `d056de3eca` (`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `packages/provider-registry/data/*`, `src/main/core/paths/pathRegistry.ts`); CHATSY `package.json`, `pnpm-lock.yaml`, `scripts/chatsy/check-chatsy-artifacts.mjs`, `src/main/core/paths/pathRegistry.ts`.
- **Evidencia:** `evidence/package-diff-up-vs-chatsy.txt`; `evidence/schema-build-delta.txt`; `git diff 31451eff..947ccd -- pnpm-workspace.yaml`; `scripts/chatsy/check-chatsy-artifacts.mjs` (FORBIDDEN_TOKENS/requisitos); `upstream-reference/docs/dev/references/ai/local-models.md`.
- **Beneficio:** Migrar a paquetes npm versionados puede simplificar fijado de dependencias y soporte multiplataforma si CHATSY HOME lo adopta.
- **Dependencias:** Tren de dependencias H-06; `packages:build`/tarball/build reproducible; revisión legal/notice; claves path en H-07; validación de registro npm/offline install; no cambia por sí solo la app si D-02 se difiere.
- **Riesgo:** Alto si se mezcla: el lockfile/repositorios cambian, los paquetes `@mlx-node` pueden requerir binarios por arquitectura/plataforma, `@mlx-node/core` overrides afectan empaquetado, el nuevo catálogo/JSON puede contener URLs/modelos no revisados; no adoptar sin D-02 y H-07.
- **Portabilidad:** Depende de red en primer uso de modelos/runtimes; `pathRegistry` CHATSY actual no define las claves; los archivos deben quedar dentro de `chatsy-data`; peso extra en USB; validar que no introduce rutas absolutas fuera de la carpeta portable; `@mlx-node` npm cambia el modelo de instalación offline (`pnpm install --frozen-lockfile`).
- **Compatibilidad TASTE/Vault:** Sin impacto directo; no usar endpoints cloud; las claves siguen en Vault.
- **Licencia:** `@mlx-node/*` y bridge Ryzen de terceros: **revisar licencias/avisos antes de adoptar**; el checker actual de artefactos y `THIRD_PARTY_NOTICES.md` deberán actualizarse; no se verificó compatibilidad en esta auditoría.
- **Esfuerzo:** L · **Prioridad:** P4 · **Recomendación:** `DEFER` (con `INVESTIGATE` de licencias/dependencias como prerrequisito).

### D-05 — Proveedores locales externos (Ollama, LM Studio, llama.cpp, OpenAI-compatible personalizado, CHATSY HOME)
- **Subsistema:** D — LOCAL AI · proveedores locales/independientes.
- **Descripción:** CHATSY mantiene proveedores locales/HTTP opcionales desacoplados (Ollama, LM Studio, llama.cpp, vLLM/OpenAI-compatible, CHATSY HOME sembrado como OpenAI-compatible) y proveedores personalizados; Ollama/LM Studio no son modificados por upstream v2.2.12 (su único cambio relacionado es parche de tolerancia de tool_calls/D-02).
- **Estado upstream:** Sin cambios funcionales en Ollama/LM Studio en la ventana (el catálogo los menciona como proveedores externos; la pila gestionada no los sustituye).
- **Estado CHATSY:** Presente y validado por `PROVIDERS_VALIDATION.md` (CHATSY HOME, Command Code, OpenCode, proveedores locales priorizados); `chatsy:providers:check` OK; sin credenciales reales.
- **Archivos/commits:** CHATSY `src/shared/data/presets/providers`/`packages/provider-registry`, `src/main/ai/provider/*`, `src/renderer/pages/settings/ProviderSettings/ProviderList/*`, `ChatsyHomeProviderSeeder.ts`; upstream sin commit nuevo específico en la ventana.
- **Evidencia:** `docs/chatsy/PROVIDERS_VALIDATION.md`; `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` (“Ollama y LM Studio — ALREADY SOLVED”); `evidence/provider-registry-delta.txt` (sin cambios de providers locales en upstream).
- **Beneficio:** Independencia de proveedor y uso de servidores locales sin gestionar procesos/binarios; alinea con LOCAL AI independiente y OpenRouter.
- **Dependencias:** Mantener desacoplados de D-02; si se adopta la pila gestionada, no debe reemplazar ni secuestrar configuración de estos proveedores; validar modelos/configuraciones personalizadas.
- **Riesgo:** Bajo (no cambiar); riesgo si D-02 introduce un proveedor `localLlm` que compita con configuración existente o cambie selectores por defecto; preservar CHATSY HOME y proveedores personalizados.
- **Portabilidad:** Sin impacto; configuraciones en SQLite/preferencias portables; no requiere runtime propio.
- **Compatibilidad TASTE/Vault:** Las API keys de proveedores siguen protegidas por Vault/preferencias secretas existentes; TASTE registry de proveedores debe seguir funcionando.
- **Licencia:** Código y clientes existentes; sin nuevos componentes.
- **Esfuerzo:** 0 (preservar) · **Prioridad:** P0 · **Recomendación:** `KEEP OURS` / `ALREADY PRESENT`.

---

## E. WORK

### E-01 — Paquetes P01–P05, CS-WORK y correcciones propias ya integrados
- **Subsistema:** E — WORK / portabilidad / proveedores / documentos.
- **Descripción:** La integración `ef8079` ya contiene las adaptaciones selectivas previas: P01 (U01-01..05, U06-02..05 vía CS-DEV-001), P02 (U02-01..07 y CS-WORK-001/002/003 vía CS-DEV-002A/B), P03 (U03-01..05 slice vía CS-DEV-003), P04 (U04-01 vía CS-DEV-004), P05 (U05-01/02 vía CS-DEV-005), más U06-01 sigue `DEFER`, CS-FIX-001 (Pi Durable build), CS-FIX-002 (Vault) y CS-TASTE-001/002-A1.
- **Estado upstream:** Commits correspondientes presentes en v2.2.12, salvo U06-01/U03-06/U03-07/U04-02..04 que siguen diferidos.
- **Estado CHATSY:** Presente en `chatsy-integration`: commits `386f28471b`, `7aab595cfd`, `61b1e1dec3`, `4d65032187`, `3d432695cd`, `1da0ff12e2`, `9de3e7ecc3`, `6e16ee9663`, `ebefeee938`, `6e2ca4a36a`, `5f78043064`, `c4a5b9e48e`, `bc632e96c7`, `f9eacd3dab`, `490a4f9107`, `606b1fd9bb`, `d9d99c5a20`, `28063ecb1a`, `f98f56fcfa`, `372f57adb1`, etc. Reportes en `docs/agent-reports/extra/CS-DEV-002A..005*` y `docs/agent-reports/diesel/CS-DEV-001_PORTABLE_SAFETY.md`.
- **Archivos/commits:** ver `evidence/chatsy-commits-above-ancestor.txt` y reportes CS-DEV; mapeo de provenance en `CS-DEV-00x_UPSTREAM_ADAPTATION.md`.
- **Evidencia:** `evidence/baseline-verification.txt`; `docs/agent-reports/extra/CS-DEV-002B_UPSTREAM_ADAPTATION.md`, `CS-DEV-003_UPSTREAM_ADAPTATION.md`, `CS-DEV-004_UPSTREAM_ADAPTATION.md`, `CS-DEV-005_UPSTREAM_ADAPTATION.md`, `CS-DEV-002B_WORK_RUNTIME_RESILIENCE.md`, `CS-FIX-001_PI_DURABLE_BUILD_REGRESSION.md`, `CS-TASTE-002-A1_CORRECTION_REPORT.md`; `docs/agent-reports/diesel/CS-DEV-001_PORTABLE_SAFETY.md`. Pruebas reportadas: U02-03..07 focalizadas; typecheck/build OK; TASTE 173/173; Vault/fix previos.
- **Beneficio:** Preserva seguridad de datos/workspace, compactación/estados, recuperación MCP/Pi Durable, compatibilidad de proveedores, descarga local, documentos/browser y correcciones propias de CS-WORK-001/002/003 (que upstream no trae).
- **Dependencias:** No deshacer estos cambios al adoptar upstream; conflictos esperados en archivos que upstream también tocó (prompts, Claude Code, notificaciones, runtime Pi Durable, stream manager); usar los reportes CS-DEV como contrato de adaptación.
- **Riesgo:** Si se aplica un cherry-pick upstream sin reconciliar, se pueden sobrescribir los fixes CS-WORK o la autorización TASTE; mantener capas separadas y pruebas de regresión.
- **Portabilidad:** Ya validado (typecheck/build, smoke focalizado Vault/TASTE según reportes); no cambia el baseline auditado.
- **Compatibilidad TASTE/Vault:** Preservar TASTE/Vault; CS-FIX-002/CS-TASTE-002-A1 son parte de este estado base.
- **Licencia:** Código CHATSY/adaptaciones; sin cambios.
- **Esfuerzo:** 0 (preservar) · **Prioridad:** P0 · **Recomendación:** `ALREADY PRESENT`.

### E-02 — Continuación de Bash en segundo plano y finalización de shell en Pi Durable
- **Subsistema:** E — WORK · Pi Durable / herramientas de shell.
- **Descripción:** Upstream guarda comandos Bash largos tras el foreground wait (`c01ee5f822`), añade máquina de estados `shellCompletion` y reanuda la respuesta propietaria cuando termina un Bash en segundo plano (`dc05a7dfee`, notificaciones `AgentTaskNotification*`), con documentación de plazos (`5cbe84a780`); backports relacionados de Pi Durable (`#30019` ya adaptado U02-03).
- **Estado upstream:** Presente (`dc05a7dfee` 44 archivos; `c01ee5f822` 7; `5cbe84a780` docs); nuevos `src/main/ai/agentSession/shellCompletion.ts`, `AgentTaskNotificationDispatchService.ts` (198 líneas), `AgentTaskNotificationService.ts` (823 líneas), cambios `DurableBackend.ts`, `PiDurableRuntimeConnection.ts`, `durableDesktop.ts`, `TerminalTools.ts`.
- **Estado CHATSY:** No adaptado; CHATSY tiene `packages/agent-runtime-pi-durable` y `src/main/ai/runtime/piDurable/*` con CS-WORK-001/002/003 y U02-03/04a/06; no tiene `shellCompletion.ts` ni los servicios `AgentTaskNotificationService`/`AgentTaskNotificationDispatchService` (ausentes verificados en el diff CHATSY↔upstream). `c01ee5f822`/`dc05a7dfee` habían sido diferidos por propuesta DIESEL (alcance feature-scale).
- **Archivos/commits:** upstream `dc05a7dfee`, `c01ee5f822`, `5cbe84a780`; CHATSY `packages/agent-runtime-pi-durable/src/**`, `src/main/ai/runtime/piDurable/*`, `src/main/ai/agentSession/AgentSessionRuntimeService.ts`, `AgentSessionDeliveryService.ts`, `src/main/ai/runtime/types.ts`.
- **Evidencia:** `git show --stat` de los commits; `evidence/upstream-commit-catalog.tsv`; ausencia de `shellCompletion.ts` en CHATSY; `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` (diferido).
- **Beneficio:** Recupera trabajo de agentes tras comandos largos sin perder la respuesta; menos comandos “colgados” percibidos; mejora de fiabilidad Work.
- **Dependencias:** Pi Durable/CS-WORK-001/002 (estado y eventos), notificaciones A-08/E-08, persistencia de mensajes (B-10 si se adopta), pruebas nativas; coordinar con E-08 para no duplicar notificaciones.
- **Riesgo:** Alto-medio: toca ciclo de vida de turnos, delivery de replies y notificaciones; puede interferir con pausas/edición de objetivos CS-WORK-002 y con streaming/aborto; requiere pruebas de contrato y nativas, no solo unitarias.
- **Portabilidad:** Sin nuevo binario ni ruta; cambios en SQLite/estado de mensajes si se añade persistencia (revisar migración); notificaciones OS deben respetar switches CHATSY y no exponer contenido sensible.
- **Compatibilidad TASTE/Vault:** Sin impacto directo; prompts/notificaciones no deben filtrar TASTE/Vault; el resume debe respetar autorización/segmentación de conversación.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** L · **Prioridad:** P3 · **Recomendación:** `ADAPT`.

### E-03 — Pi RPC nativo y entrega de Claude sin binarios de plataforma
- **Subsistema:** E — WORK · agent-runtime / empaquetado de CLIs.
- **Descripción:** Upstream añade paquete `packages/agent-runtime-pi` (RPC nativo Pi + MCP HTTP) (`44a1b1907d`) y cambia la entrega de Claude Code runtime para no empaquetar binarios de plataforma (`localLaunch.ts`, `owner.ts`, `stdioLauncher`, electron-builder exclusiones) y publica 34 paquetes runtime.
- **Estado upstream:** Presente (`44a1b1907d`; 49 archivos; nuevo `packages/agent-runtime-pi/{src/{rpc,extension,turn,index}.ts,package.json,LICENSE}`; cambios `packages/agent-runtime-claude-code`, `agent-runtime-codex`, `agent-runtime/process.ts`, `stdio.ts`, `electron-builder.yml`).
- **Estado CHATSY:** Ausente. CHATSY tiene `packages/agent-runtime-pi-acp` y `packages/agent-runtime-pi-durable` (muy modificados por CS-WORK/CS-DEV), pero **no** `packages/agent-runtime-pi`; `build:agent-runtimes`/`packages:build` de CHATSY listan paquetes explícitamente y no incluyen el nuevo; `electron-builder.yml` CHATSY ya excluye `@anthropic-ai/claude-agent-sdk-*` (`ClaudeCodeBinaryService` los descarga on-demand) — verificar si la entrega de Claude ya es equivalente o requiere `localLaunch`.
- **Archivos/commits:** upstream `44a1b1907d` (`packages/agent-runtime-pi/*`, `packages/agent-runtime-claude-code/package.json`, `src/localLaunch.ts`, `src/owner.ts`, `packages/agent-runtime/process.ts`, `stdio.ts`, `electron-builder.yml`); CHATSY `package.json` scripts `build:agent-runtimes`/`packages:build`, `electron-builder.yml`, `packages/agent-runtime-claude-code/*`.
- **Evidencia:** `git show --stat 44a1b1907d`; `evidence/package-diff-up-vs-chatsy.txt` (scripts `packages:build` distintos: upstream añade `build:agent-runtimes` que CHATSY ya hace en `build`; `@anthropic-ai/claude-agent-sdk` 0.3.350 vs 0.3.355); listado de `packages/` CHATSY sin `agent-runtime-pi`; `electron-builder.yml` CHATSY excluye `claude-agent-sdk-*`.
- **Beneficio:** Nuevo runtime Pi nativo más ligero y eventual reducción de tamaño del paquete portable al no incluir binarios de plataforma; mejor alineación con publicación npm de runtimes.
- **Dependencias:** Nueva dependencia `@modelcontextprotocol/client`/`zod` y dev `@earendil-works/pi-coding-agent` en el paquete pi; actualizar `packages:build`/lockfile; `build:agent-runtimes`; validación Windows x64/Linux/macOS; reconciliar con CS-FIX-001 y CS-WORK en pi-durable; si se adopta H-06 tren de dependencias.
- **Riesgo:** Medio-alto: introduce una superficie de ejecución/runtime nueva y cambia empaquetado/entrega de Claude; puede afectar toolchain portable, auto-download de binarios y comportamiento offline; no debe romper `agent-runtime-pi-durable`/`pi-acp` ni presets Command Code/OpenCode.
- **Portabilidad:** Cambia qué binarios se empaquetan/descargan; si se descargan runtimes al primer uso debe seguir dentro de `chatsy-data`/toolchain y respetar `ALWAYS PORTABLE`; menor tamaño de ZIP pero dependencia de red para binarios; validar que no se incluyan rutas absolutas.
- **Compatibilidad TASTE/Vault:** Sin impacto; el runtime Pi nativo debe seguir inyectando TASTE y respetando CS-WORK-003; credenciales vía Vault.
- **Licencia:** `agent-runtime-pi` MIT según `package.json`; runtimes de terceros (Claude/Codex/Pi) con sus licencias/avisos; actualizar `THIRD_PARTY_NOTICES`; no publicar a npm desde CHATSY.
- **Esfuerzo:** L · **Prioridad:** P4 · **Recomendación:** `DEFER` (evaluar con empaquetado portable real; posible `ADAPT` futuro).

### E-04 — Contratos de apertura de runtime, resource leases y compartición ACP/Codex
- **Subsistema:** E — WORK · runtimes de agentes / procesos.
- **Descripción:** Upstream introduce contratos unificados de apertura/capacidades verificadas (`06f1ede0ae`), leases de recursos y compartición ACP opt-in (`422c06c95c`, `b991352064`, `c264ae073d`), pool de runtimes de escritorio (`desktopRuntimePool.ts`), `placement.ts`, `sharedCallbacks.ts`, `CodexSessionHost`, y desacopla eventos ACP del naming de escritorio (`c188fcfecb`).
- **Estado upstream:** Presente en v2.2.12 (cuatro commits grandes: 17, 31, 33, 48, 22 archivos; paquetes `agent-runtime*` y `src/main/ai/runtime/{acp,codex,cursor,desktopRuntimePool.ts}`).
- **Estado CHATSY:** Ausente; CHATSY tiene runtime base v2.2.10 + U02-04a/b, U02-06, U05-02, CS-FIX-001/CS-WORK; no tiene `placement.ts`, `desktopRuntimePool.ts`, `sharedCallbacks.ts` ni el contrato de apertura unificado. Paquetes `agent-runtime-acp`/`codex`/`claude-code`/`cursor` sin los cambios upstream.
- **Archivos/commits:** upstream `422c06c95c`, `b991352064`, `c264ae073d`, `06f1ede0ae`, `c188fcfecb`; CHATSY `packages/agent-runtime-acp/src/*`, `packages/agent-runtime-codex/src/*`, `packages/agent-runtime-pi-durable/src/*`, `src/main/ai/runtime/*`.
- **Evidencia:** `git show --stat` de los commits; `git grep` CHATSY sin `desktopRuntimePool`/`placement`; `evidence/upstream-commit-catalog.tsv`; `CS-DEV-002B` (cambios propios en runtime/connection).
- **Beneficio:** Reduce procesos CLI duplicados y recursos consumidos con múltiples sesiones; capacidades de runtime verificadas y apertura más limpia; opción de compartición ACP/Codex.
- **Dependencias:** Tren E-03 (nuevo runtime/pi RPC) y E-02; reconciliación con adaptaciones CS-DEV-002B (estados, reconexión, autenticación) y CS-FIX-001; pruebas de coexistencia multi-sesión/ventana y limpieza de procesos; no es requisito para P1/P2.
- **Riesgo:** Alto: abstracción de procesos compartidos, leases, ciclo de vida y limpieza de hijos/terminales; puede afectar terminal/scope leases (U01-02) y seguridad de aislamiento entre sesiones/proyectos; requiere pruebas nativas reales y auditoría de fallos.
- **Portabilidad:** Sin nuevos binarios por sí solo, pero cambia spawn/launch y `process.ts`; debe preservar env NUL saneado, toolchain y limpieza de procesos; no dejar procesos huérfanos en USB/cierre.
- **Compatibilidad TASTE/Vault:** Sin impacto directo; mantener alcance de sesión/agente y separación CS-WORK-003; Vault sigue en main.
- **Licencia:** Código upstream del proyecto (MIT); sin deps nuevas destacadas.
- **Esfuerzo:** XL · **Prioridad:** P4 · **Recomendación:** `DEFER`.

### E-05 — Uso unificado de agentes locales, entrada en Settings y exportación
- **Subsistema:** E — WORK · métricas/costes locales.
- **Descripción:** Unifica el uso de agentes locales (Claude/Codex/Pi etc.) con `ai_usage_record`, mueve la entrada de Usage a Settings, añade análisis/heatmap y exportación a hoja de cálculo (`UsageExportMenu`, `usageExport`), y reutiliza `FileSaveStreamService`.
- **Estado upstream:** Presente (`bfd2ec9c8a`, 68 archivos; nuevos `src/renderer/pages/settings/UsageSettings/{UsageExportMenu,usageExport}.ts`, `src/main/services/file/FileSaveStreamService.ts`, cambios `AiUsageRecordService`, `LocalAgentUsage`, `settingsMenu`, `routes`).
- **Estado CHATSY:** Parcial: tiene `AiUsageRecordService`, `UsageSettings`, `LocalAgentUsage`, `agentUsage` y `aiUsageRecord` schema de v2.2.10; no tiene `UsageExportMenu`, `usageExport.ts`, `FileSaveStreamService` ni la unificación de usage local. CHATSY no usa Cherry Cloud; los datos de coste locales son propios/agregados.
- **Archivos/commits:** upstream `bfd2ec9c8a` (`src/main/data/services/AiUsageRecordService.ts`, `src/main/services/file/FileSaveStreamService.ts`, `src/renderer/pages/settings/UsageSettings/*`, `src/main/ai/runtime/{claudeCode/LocalClaudeConnection,codex/CodexSessionHost}.ts`); CHATSY `src/renderer/pages/settings/UsageSettings/*`, `src/main/data/services/AiUsageRecordService.ts`, `src/shared/ai/localAgentUsage.ts`.
- **Evidencia:** `git show --stat bfd2ec9c8a`; `evidence/upstream-commit-catalog.tsv`; `git diff` CHATSY↔upstream en `UsageSettings`; `evidence/package-diff` sin dependencia nueva evidente (verificar libs de exportación como xlsx si aparecen en commit).
- **Beneficio:** Visibilidad de coste/uso de agentes locales y exportación útil para el propietario; base para futura memoria de rendimiento TASTE (C-04).
- **Dependencias:** C-04 (compatibilidad `ai_usage_record`), E-02/E-03/E-04 si se amplían runtimes; `FileSaveStreamService` comparte cambios con H-03/File; no requerir Cherry Cloud ni facturación externa; validar que las fuentes de usage no dependan de OAuth Cherry.
- **Riesgo:** Medio: cambios en agregación/atribución de costes y UI; el commit toca conexiones Claude/Codex (puede solaparse con E-03/E-04) y `file.ts`/streams; preservar datos existentes y pruebas de calculations; evitar exponer prompts/contenido en export.
- **Portabilidad:** Guardado local por streaming; no cambia rutas fuera de `chatsy-data`; export a archivo elegido por el usuario; sin red.
- **Compatibilidad TASTE/Vault:** Compatible con C-04; no alterar Vault; no exportar credenciales; TASTE performance sigue deshabilitado por defecto.
- **Licencia:** Código upstream del proyecto; verificar licencias de librerías de exportación si se añaden (p. ej. generador XLSX/CSV; el commit puede usar CSV/streams nativos).
- **Esfuerzo:** M–L · **Prioridad:** P3 · **Recomendación:** `ADAPT`.

### E-06 — Actualización in-place de CLIs de agentes locales
- **Subsistema:** E — WORK · agentes locales/instalación.
- **Descripción:** Upstream permite actualizar CLIs instalados localmente desde la app, con self-upgrade nativo y soporte npm/pnpm/bun, más guía Homebrew (`9d12e2d5e6`; `AgentUpgradeControl.tsx`, `LocalAgentInstallService`, `upgradeOwnership.ts`, `installPolicy.ts`).
- **Estado upstream:** Presente (`9d12e2d5e6`, 32 archivos + locales).
- **Estado CHATSY:** Ausente; CHATSY tiene `LocalAgentInstallService` base y presets; no tiene `AgentUpgradeControl` ni ownership de upgrade; la propuesta DIESEL lo difirió por riesgo de self-updaters fuera del toolchain portable.
- **Archivos/commits:** upstream `9d12e2d5e6` (`packages/agent-runtime-{claude-code,opencode-acp}/src/cli.ts`, `packages/agent-runtime/src/cli.ts`, `src/main/services/cliHost/*`, `src/renderer/components/localAgent/AgentUpgradeControl.tsx`); CHATSY `src/main/services/cliHost/LocalAgentInstallService.ts` y equivalentes.
- **Evidencia:** `git show --stat 9d12e2d5e6`; `evidence/upstream-commit-catalog.tsv`; `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` (§4 descartes: updates CLI `9d12e2d5` DEFER).
- **Beneficio:** Conveniencia de mantener CLIs actualizados sin salir de la app.
- **Dependencias:** Definir política de propiedad/ Ubicación de binarios externos vs toolchain portable; E-03/E-04 pueden cambiar launch/CLI; pruebas en Windows/Linux; no ejecutar self-updaters automáticamente.
- **Riesgo:** Alto: escribir/ejecutar instaladores fuera de `chatsy-data`, cambios de versión no reproducibles, permisos, red, Homebrew ausente en Windows, posible conflicto con toolchain versionado CHATSY; no apto mientras ALWAYS PORTABLE sea obligatorio sin opt-in explícito.
- **Portabilidad:** Impacto directo negativo si modifica CLIs globales/`PATH`; requeriría confirmación explícita y confinamiento al toolchain portable si existe; no incluir en build por defecto.
- **Compatibilidad TASTE/Vault:** Sin impacto directo; no usar credenciales fuera de Vault.
- **Licencia:** Código upstream del proyecto; CLIs de terceros con sus licencias; no redistribuir binarios.
- **Esfuerzo:** M · **Prioridad:** P4 · **Recomendación:** `DEFER`.

### E-07 — Defaults de worktree y mejoras del plugin VCS
- **Subsistema:** E — WORK · proyectos/worktrees/Git.
- **Descripción:** Upstream añade defaults de sesión por worktree (base ref remota, modo de workspace por proyecto, opciones de sesión/fork limitadas a checkout actual o nuevo worktree), badge de worktree en sidebar, detalles de proyecto/worktree en sesión, consolidación de cambios Git (`GitDiffPanel` → `VcsDiffHeaderActions`), resolución de refs por Git completo, etc. (`8db8b1a9cb`, `7f02be1e6a`, `f6cde83d22`, `135e0255ad`, `b6ec748f18`, `88b973548d`, `60ec0721ea`).
- **Estado upstream:** Presente en v2.2.12; `plugins/vcs` y `packages/plugin-sdk` son los archivos con más cambios (51 archivos en `8db8b1a9cb`; además borra `GitDiffPanel.tsx`/`diffPanelModel.ts` y añade `VcsDiffHeaderActions`/`vcsDiffSource`).
- **Estado CHATSY:** Base idéntica al ancestro en `plugins/vcs`, `plugins/github`, `packages/plugin-sdk`, `packages/plugin-cli` (diff CHATSY desde ancestro = 0), por lo que el conflicto textual es bajo; CHATSY no tiene `projectSettings.ts`, `WorktreeBaseRefPicker.tsx`, `VcsWorktreeSidebarBadge` nuevos ni defaults. Tiene CHATSY WORK/session isolation propia (CS-WORK/U02-01) que debe preservarse.
- **Archivos/commits:** upstream `8db8b1a9cb`, `7f02be1e6a`, `f6cde83d22`, `135e0255ad`, `b6ec748f18`, `88b973548d`, `60ec0721ea` (`plugins/vcs/src/server/{projectSettings,settings,refs,worktreeProvisioner}.ts`, `ui/*`, `packages/plugin-sdk/src/{server,ui}/agent/index.ts`); CHATSY `plugins/vcs/*`, `plugins/github/*`, `packages/plugin-sdk/*`.
- **Evidencia:** `git diff --stat 31451eff..ef8079 -- plugins/vcs plugins/github packages/plugin-sdk packages/plugin-cli` (vacío en lado CHATSY); `git show --stat 8db8b1a9cb`; `evidence/upstream-commit-catalog.tsv`.
- **Beneficio:** Flujo de trabajo con worktrees más seguro y cómodo; alineación de detalles de sesión; resolución de refs y validaciones Git más robustas.
- **Dependencias:** `plugin-sdk` API nueva (agente/workspace), locales de plugin (no es-MX propio; revisar), UI de sesiones/proyecto (`E-10`), tests de plugin-vcs; `88b973548d`/`60ec0721ea` son fixes de seguridad/validación a incluir aunque se difiera el resto; no requiere migración SQL nueva (plugin KV/estado existente).
- **Riesgo:** Medio: cambios amplios en UI de diff/worktrees y eliminación de `GitDiffPanel` (puede romper enlaces/expectativas CHATSY); `worktreeProvisioner` ejecuta Git y crea worktrees (riesgo operativo); el plugin-sdk cambia contratos de otros plugins (github/vcs); no romper CS-WORK-003 aislamiento de proyecto/sesión.
- **Portabilidad:** Worktrees se crean en repos del usuario (fuera de `chatsy-data`) por diseño; no confundir con datos portables; configuración por proyecto en plugin KV SQLite; sin nuevas dependencias; requiere Git disponible y pruebas Windows/Linux.
- **Compatibilidad TASTE/Vault:** Sin impacto directo; no guardar credenciales Git en Vault cambios; TASTE proyecto puede usar IDs de proyecto/workspace existentes; preservar alcance.
- **Licencia:** Código upstream del proyecto/plugins MIT; sin deps nuevas.
- **Esfuerzo:** L · **Prioridad:** P3 · **Recomendación:** `ADAPT` (separar fixes de validación `88b973548d`/`60ec0721ea` como H-03 prioritario; el resto tras E-10).

### E-08 — Entrega entre sesiones, notificaciones de tareas de agente y tareas en segundo plano
- **Subsistema:** E — WORK · notificaciones/delivery/UI de agente.
- **Descripción:** Upstream refina la presentación de entregas entre sesiones (`#29883`), mueve tareas en segundo plano y paradas de tarea a la sesión/right pane, agrega tareas en una cápsula de estado del composer y notificaciones de tareas de agente; backports `#30015`/`#30022`/`#30106` ajustan estructura de grupos de sesión, detalles y acciones.
- **Estado upstream:** Presente (`58086badad`, `b9bd28ebee`, `135e0255ad`, `10478bdace`, `b6ec748f18`, `f6cde83d22`); nuevos `AgentSessionBackgroundTasks.tsx` movido, `AgentRunTaskStops.tsx`, cambios `AgentRightPane`, `AgentSessionMessages`, `useAgentChatRuntimeState`, `useSessionGroupStructure`, locales.
- **Estado CHATSY:** Parcial: CHATSY tiene `AgentSessionBackgroundTasks` en la ruta base `src/renderer/pages/agents/messages/AgentSessionBackgroundTasks.tsx` y `AgentRightPane` base; no tiene `AgentRunTaskStops.tsx`, `useSessionGroupStructure` nueva, ni la presentación de entregas cross-session. `AgentTaskNotificationService` ausente (E-02).
- **Archivos/commits:** upstream `58086badad` (26 archivos), `b9bd28ebee` (30), `135e0255ad` (15), `10478bdace` (17, sesiones/estructura), `b6ec748f18` (22); CHATSY `src/renderer/pages/agents/messages/*`, `AgentRightPane/*`, `Sessions.tsx`, `useSessionGroupStructure.ts`, `src/main/ai/agentSession/*`.
- **Evidencia:** `git show --stat` de los commits; `evidence/upstream-commit-catalog.tsv`; ausencia de `AgentRunTaskStops.tsx` en CHATSY; diff CHATSY↔upstream en carpeta agents/notifications.
- **Beneficio:** Mejor comprensión de tareas en curso/pendientes y de entregas entre sesiones; notificaciones más útiles; UI de sesiones más coherente.
- **Dependencias:** A-08 (desacoplo notificaciones), E-02 (notificaciones de tareas Bash), E-10 (UI de sesiones/detalles), U02-06/CS-DEV-002B (estados de sesión) ya adaptados; coordinar con `workspaceProvisioningCard`/B-10.
- **Riesgo:** Medio: cambios en estado de sesión/right pane y notificaciones; puede chocar con CS-DEV-002B (estados `idle`/background) y U02-01 (aislamiento de sesiones); requiere pruebas renderer/main focalizadas; no romper agrupación de sesiones CHATSY.
- **Portabilidad:** Sin cambios de datos nuevos relevantes; preferencias/estado local; notificaciones OS respetan switches; no deps nuevas.
- **Compatibilidad TASTE/Vault:** Sin impacto; las notificaciones no deben exponer datos sensibles; TASTE sigue igual.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** M–L · **Prioridad:** P3 · **Recomendación:** `ADAPT`.

### E-09 — Aprobaciones, política de herramientas y hardening del composer
- **Subsistema:** E — WORK / H — SEGURIDAD · aprobaciones, tools, composer.
- **Descripción:** Upstream restaura atajos de aprobación/preguntas (`#28995`), simplifica salida de herramientas y atajos (`#29656`), mantiene tarjetas de interacción dentro del ancho del composer (`#30052`), evita selección accidental de cabecera/muestra comandos completos (`#29637`), protege turnos Claude Code contra resultados vacíos/coalescidos (`#29743`), rechaza herramientas MCP deshabilitadas antes de pedir aprobación (`#29320`), y extrae programa de shell en `commandPolicy` + UI `shellCommandProgram` (`#30042` `ca6f0a0005`).
- **Estado upstream:** Presente (`584bb21018`, `27491a45bf`, `16cf6b2f6b`, `39392c9f91`, `701bc95757`, `308b3e9770`, `ca6f0a0005`).
- **Estado CHATSY:** Parcial: CHATSY tiene U05-02 en Claude Code (guard PDF/supportsDocuments), U02-06 estados y base de `toolApproval`/`mcpTools`; no tiene `chatGate.ts`/`nativeDecision.ts` (introducidos por #28717), ni `shellProgramExtractor.ts`, ni `AgentRun...`; `ClaudeSdkConnection` divergió por U05-02. Los archivos `src/main/ai/toolApproval/*` son en su mayoría de v2.2.10 con adaptaciones U05-02.
- **Archivos/commits:** upstream `27491a45bf` (55 archivos), `584bb21018` (5), `16cf6b2f6b` (12), `39392c9f91` (11), `701bc95757` (6), `308b3e9770` (3; referencia a `chatGate.ts` de #28717), `ca6f0a0005` (43; `toolApproval/commandPolicy/shellProgramExtractor.ts`, `ipc/handlers/toolResult.ts`, `MessagePartsRenderer`/`ToolBlockGroup`, locales); CHATSY `src/main/ai/toolApproval/*`, `src/main/ai/runtime/claudeCode/{ClaudeSdkConnection,settingsBuilder,hooks}.ts`, `packages/agent-runtime-claude-code/src/{control,owner,projection}.ts`, `src/renderer/components/composer/*`.
- **Evidencia:** `git show --stat` de cada commit; `git grep` CHATSY sin `shellProgramExtractor`/`chatGate`; diff CHATSY↔upstream en `toolApproval` y Claude Code; `docs/agent-reports/extra/CS-DEV-005_UPSTREAM_ADAPTATION.md` (divergencias Claude Code).
- **Beneficio:** Flujos de aprobación más seguros/consistentes, menos falsos positivos/ruido de herramientas, y política de shell más precisa (evita ejecución/permiso incorrecto).
- **Dependencias:** `#29320` en CHATSY requiere adaptar a la lógica de aprobación existente (`mcpTools.ts`/tool approval) sin importar `chatGate`; `#29743` requiere reconciliar con U02-03/U05-02/CS-FIX-001; `ca6f0a0005` parte de UI depende de A-04; la parte de `commandPolicy` requiere revisión de seguridad y tests de extracción de shell; i18n es-MX.
- **Riesgo:** Medio-alto: cambios en aprobación/política de herramientas son seguridad-sensibles; `shellProgramExtractor` puede cambiar qué comando se considera aprobado (requiere matriz de shells Windows/POSIX); `27491a45bf` simplifica salida y atajos (puede romper expectativas UI/teclado); Claude control guard puede alterar turnos activos.
- **Portabilidad:** Sin nuevos binarios/datos; la política de shell debe considerar Windows `cmd/powershell` y POSIX; respetar entorno saneado/NUL; sin impacto de rutas portables.
- **Compatibilidad TASTE/Vault:** Sin impacto directo; `TasteMemoryTool`/herramientas internas deben seguir el flujo de aprobación/configuración sin exponer Vault; no relajar reglas de aprobación de TASTE/Vault.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** M–L · **Prioridad:** P2 · **Recomendación:** `ADAPT` (aplicar primero fixes de bajo riesgo `584bb21018`, `16cf6b2f6b`, `39392c9f91`, `#29320`; `ca6f0a0005` y `#29743` con revisión de seguridad específica).

### E-10 — UI de sesiones/proyectos/agente y correcciones de workspace
- **Subsistema:** E — WORK · UI de sesiones, proyectos, workspace.
- **Descripción:** Upstream añade acción “crear proyecto” en cabecera (`c7a0a43241`), agentes auto-creados en modo smart approval (`910d1bdfdb`), corrige badges/acciones de sesión y layout (`3b89a4bc4a`, `1137f42ce7`, `ae43b9e294`, `c204dd4ffb`, `0026190687`), alinea preview de provisioning (`4788f71569`), mejora selector/lista de sesiones (`b132d5ec2e`, `5babf768c7`), y la parte UI de `#29978` (provisioning card/mensajes). La parte DB/orden está en B-10.
- **Estado upstream:** Presente en v2.2.12 (varios commits; listas en catálogo por asunto `agent-sessions`/`agent-workbench`/`agent-create`).
- **Estado CHATSY:** Base v2.2.10 con adaptaciones CS-DEV-002A/002B (aislamiento de sesión/workspace, estados, goals) y CS-WORK-003 (instrucciones globales); no tiene las mejoras UI nuevas ni `AgentRunTaskStops`; varios archivos `AgentChat.tsx`/`AgentPage.tsx`/`Sessions.tsx` divergen por CS-DEV/CS-WORK.
- **Archivos/commits:** upstream `c7a0a43241`, `910d1bdfdb`, `3b89a4bc4a`, `1137f42ce7`, `ae43b9e294`, `c204dd4ffb`, `0026190687`, `b132d5ec2e`, `4788f71569`, `5babf768c7`, `432d7599af`; CHATSY `src/renderer/pages/agents/*`, `components/sessions/*`, `AgentRightPane/*`, `shared/data/cache/cacheSchemas.ts`.
- **Evidencia:** `git show --stat` de los commits; diff CHATSY↔upstream en `AgentChat.tsx`/`Sessions.tsx`; `CS-DEV-002A_WORK_SESSION_INTEGRITY.md`/`CS-DEV-002B_WORK_RUNTIME_RESILIENCE.md` (cambios CHATSY que deben preservarse).
- **Beneficio:** Mejor administración de proyectos/sesiones y estados de aprobación; menos confusión visual; mantiene coherencia con Work.
- **Dependencias:** E-08 (detalles/background tasks), B-10 (si se adopta provisioning/mensajes), A-04/A-09 (UI), CS-DEV-002A (aislamiento) y CS-WORK-003 (contexto de proyecto); no aplicar cambios que reutilicen sesiones o hereden workspace de forma ya corregida por CHATSY.
- **Riesgo:** Medio: archivos con divergencia propia; cambios de sesión pueden afectar selección/workspace; `AgentPage`/`AgentChat` ya fueron parcheados por CS-DEV-002A; requiere pruebas focalizadas de sesiones/proyectos y E2E.
- **Portabilidad:** Sin datos nuevos; preferencias UI; si `#29978` toca migración, coordinar con B-10/H-04.
- **Compatibilidad TASTE/Vault:** Sin impacto; TASTE scope proyecto/agente debe seguir resolviéndose con IDs de proyecto; no romper CS-WORK-003.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** M · **Prioridad:** P3 · **Recomendación:** `ADAPT`.

---

## F. SKILLS / plugins / extensiones

### F-01 — Plataforma de agent-plugins y catálogo de herramientas integradas
- **Subsistema:** F — SKILLS · arquitectura de plugins/herramientas.
- **Descripción:** Refactor masivo que mueve herramientas, skills y guidance integrados a plugins gestionados en Extensions (`#28717`; 486 archivos), añade `PluginService`, `McpToolService`, `mcp_tool`/`plugin`/`plugin_component` (migración 0065), reorganiza MCP servers (`agentMemory`, `workspaceServer`, `filesServer`, `knowledgeServer`, `schedules`, `webSearchServer`, `genUiServer`, `imageGenerationServer`, etc.), gates de aprobación (`chatGate`, `claudeGate`, `piToolGate`, `nativeDecision`), y unifica el catálogo de builtin tools (`#29884`, 23 archivos; seguimiento CI `4a782e03f3`).
- **Estado upstream:** Presente en v2.2.12; 486 + 23 archivos; migración 0065 destructiva; `resources/skills` se reorganiza (nuevas cherry-agent-collaboration/management/cli-manager/knowledge-base/notifications/schedules/web-search; elimina cherry-tool-guide; mueve doctor skills).
- **Estado CHATSY:** Ausente. CHATSY tiene `packages/plugin-sdk`/`plugin-cli`, `plugins/github`/`plugins/vcs`, MCP `agentMemory`/`workspaceServer` de v2.2.10, `artifactReportingInstructions.ts` en `src/main/ai/agents/prompt/`, y `toolApproval` base + U05-02; no tiene `src/main/services/plugins/builtin*`, `PluginService`/`McpToolService`, `registerArtifactTools`/`builtinPluginTools` ni migración 0065. Sus archivos de prompt/memoria/Claude/approval tienen adaptaciones previas CS-DEV/TASTE.
- **Archivos/commits:** upstream `12e8e56095`, `4a782e03f3`, `5c51ada9aa` (`migrations/sqlite-drizzle/0065_plugin_ownership.sql`, `src/main/services/plugins/**`, `src/main/features/plugins/**`, `src/main/data/services/{PluginService,McpToolService}.ts`, `src/main/ai/mcp/servers/**`, `src/shared/ai/builtinPluginTools.ts`, `resources/skills/**`, `resources/builtin-agents/**`, UI resourceCatalog); CHATSY `src/main/ai/mcp/servers/*`, `src/main/ai/agents/prompt/*`, `src/main/ai/toolApproval/*`, `src/main/services/plugins/*` (solo registry actual), `src/main/features/plugins/*`.
- **Evidencia:** `git show --stat 12e8e56095` (escala y nuevos archivos); `evidence/schema-build-delta.txt` (migración 0065 y su contenido destructivo); `git grep` CHATSY sin `PluginService`/`builtinPluginTools`/`registerArtifactTools`; `CS-TASTE-002_MEMORY_ARCHITECTURE.md` (integración prompt/memoria que se rompería con reescritura literal); `evidence/local-ai-summary` no relevante.
- **Beneficio:** Gestión unificada de herramientas/skills/guidance por agente, plugins integrados con permisos y switches, mejor base para CHATSY SKILLS y extensibilidad.
- **Dependencias:** Migración H-04 (0065), F-02 (si se quiere distribución firmada), E-02/E-03/E-04 (runtimes), C-02 (memoria/prompt/TASTE), E-09 (tool approval), A-04/A-05 (render de timeline/tool), H-07 (rutas portables); es un cambio arquitectónico multi-fase, no un cherry-pick.
- **Riesgo:** Muy alto: 500+ archivos, reescritura de MCP servers y prompt builder, migración SQL destructiva (`DROP COLUMN`/recreate tables), cambios de nombres de herramientas (`mcp__cherry-tools__config` → `mcp__workspace__config`, `mcp__files__to_markdown` vs CHATSY `mcp__cherry-tools__to_markdown`), conflicto directo con TASTE/CS-WORK/U05-02/U02-05; necesita pruebas de todas las rutas Claude/Pi/ACP y migración sintética/backup.
- **Portabilidad:** La migración afecta `chatsy-data/profile/cherrystudio.sqlite`, con riesgo de pérdida si falla; nuevas rutas/plugins externos deben respetar `chatsy-data`; nuevos skills/recursos deben pasar `chatsy:artifacts:check`/branding; no introducir catálogos CherryHQ.
- **Compatibilidad TASTE/Vault:** Crítica: `promptContext.ts`/`buildAgentPrompt.ts`/`durablePrompt.ts` deben preservar inyección TASTE/dedupe y CS-WORK-003; `agentMemory` sigue separado de TASTE; Vault solo en main; no exponer secretos de plugins.
- **Licencia:** Código upstream del proyecto (MIT/AGPL); recursos/skills propios del repo; sin nuevas dependencias obligatorias en CHATSY (salvo lockfile upstream por otras partes).
- **Esfuerzo:** XL · **Prioridad:** P4 · **Recomendación:** `DEFER` (plan maestro separado, migración y pruebas; no importar en bloque).

### F-02 — Tarballs npm firmados y catálogo oficial de plugins
- **Subsistema:** F — SKILLS · cadena de suministro/distribución.
- **Descripción:** Upstream publica plugins revisados vía npm trusted publishing (`987a87e70e`), firma actualizaciones de catálogo para tarballs npm verificados (`8d507bd20b`), verifica tarballs npm contra catálogo firmado antes de extraer (`f302386e44`) y empaqueta/verifica un único tarball npm (`c2b8236e48`); añade `libnpmpack`.
- **Estado upstream:** Presente; el propio cliente oficial no tiene caller de producción en target según evaluación DIESEL; maquinaria criptográfica y scripts `scripts/official-plugins/*`.
- **Estado CHATSY:** Parcial: tiene `src/main/features/plugins/package/official/{archive,contracts,manifest,trust}.ts` y tests de archivo/manifiesto/trust (maquinaria Ed25519/ZIP dormante, sin `OfficialPluginClient.ts` ni download verification), pero no tiene `libnpmpack` (`evidence/package-diff`); CHATSY fuerza catálogos remotos opt-in (`app.privacy.remote_catalogs.enabled=false`, auth en `skill.*`) y `chatsy:artifacts:check` prohíbe URLs CherryHQ. No hay canal npm propio CHATSY ni claves.
- **Archivos/commits:** upstream `f302386e44`, `8d507bd20b`, `987a87e70e`, `c2b8236e48` (`scripts/official-plugins/{release,publish,package,reproduce,target}.ts`, `.github/workflows/plugin-release.yml`, `src/main/features/plugins/package/official/{OfficialPluginClient.ts,archive,contracts,trust}.ts`, tests `officialDownload.test.ts`/`officialFixture.ts`, `package.json`, `pnpm-lock.yaml`); CHATSY `src/main/features/plugins/package/official/{archive,contracts,manifest,trust}.ts`, `src/main/ipc/handlers/skill.ts`.
- **Evidencia:** `git show --stat` de los commits; `evidence/package-diff-up-vs-chatsy.txt` (`libnpmpack` solo upstream); `docs/chatsy/MISSION_026_V040_RELEASE_REPORT.md` (Extensions: consentimiento remoto, catálogo CherryHQ no incorporado); `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` U06-06 (`DEFER`).
- **Beneficio:** Integridad fuerte de plugins oficiales si CHATSY tuviera catálogo/canal propio; no aplica a instalación local actual.
- **Dependencias:** Infraestructura npm/CI propia de CHATSY, generación de claves/rotación/revocación, cambios lockfile (`libnpmpack`), no usar claves/URLs CherryHQ; F-01 si se adopta el modelo de plugins; `fflate` actual debe conservarse (DIESEL alerta).
- **Riesgo:** Alto operativo/credenciales; sin caller real hoy; cambiar `package.json`/lockfile; riesgo de usar catálogo/claves equivocados; no es protección activa perdida al no adoptarlo.
- **Portabilidad:** Añade dependencia npm (`libnpmpack`) y flujos CI; no impacto directo en layout portable si no se activa; verificar instalación offline/reproducible y licencias.
- **Compatibilidad TASTE/Vault:** Sin impacto; no almacenar claves de firma en Vault sin diseño; no reemplazar consentimiento remoto CHATSY.
- **Licencia:** Código upstream del proyecto; `libnpmpack`/npm tooling MIT/Apache según versión (verificar avisos); conservar `fflate`.
- **Esfuerzo:** L · **Prioridad:** P4 · **Recomendación:** `DEFER` (no adoptar claves/catálogo CherryHQ; solo con canal propio CHATSY).

### F-03 — Lote de UX/validación de Extensiones, Skills y plugins
- **Subsistema:** F — SKILLS · UI/validación.
- **Descripción:** Conjunto de fixes pequeños de Extensions/plugins: mantener toggles sincronizados y bloqueados por plugin padre (`5eb315c78d`, `4e0e3aa447`, `93fb57436d`), conservar foco/scroll/ventanas estrechas en revisión de plugins y skills (`5848b1d19a`, `97762d429f`, `e790479bc0`, `b97df5bc6f`, `af2eb30ca3`, `6c8a7d1a6e`, `623ce3c01e`), límites de categoría en scan (`5daf91b221`), etiqueta local ZIP (`98253c7b4a`), rechazo de IDs de skills con forma de nombre en imports de sistema (`fee1ee5a50`), validación de rangos de engine (`c4e88e016a`), conservar límites de argumentos stdio (`cdd5b60aa3`), help de URL Git (`7e8f864612`), localización de nombres de plugin (`846892df0c`), mover gestión de agentes a Mis Extensiones (`305ef00d7c`), corrección de docs/cierra títulos.
- **Estado upstream:** Presente en v2.2.12 (muchos commits pequeños).
- **Estado CHATSY:** Base v2.2.10 con `ExtensionsLayout`, `ExtensionsSourcesPage`, `MarketplacePage`, `useMarketplace`, `skill.ts` modificados en CHATSY (MISSION_026) para consentimiento remoto; no tiene los fixes nuevos.
- **Archivos/commits:** upstream `5eb315c78d`, `4e0e3aa447`, `93fb57436d`, `5848b1d19a`, `97762d429f`, `e790479bc0`, `b97df5bc6f`, `af2eb30ca3`, `6c8a7d1a6e`, `623ce3c01e`, `5daf91b221`, `98253c7b4a`, `fee1ee5a50`, `c4e88e016a`, `cdd5b60aa3`, `7e8f864612`, `846892df0c`, `305ef00d7c`, `98253c...`, `623...` (`src/renderer/pages/extensions/**`, `src/main/features/plugins/**`, `packages/plugin-sdk/*`, `src/main/ipc/handlers/skill.ts`, locales); CHATSY `src/renderer/pages/extensions/*`, `src/main/ipc/handlers/skill.ts`, `src/renderer/pages/marketplace/*`.
- **Evidencia:** catálogo upstream (`skills` área); `git show --stat` de cada; `docs/chatsy/MISSION_026_V040_RELEASE_REPORT.md` (consentimiento/catálogos) y `src/main/ipc/handlers/skill.ts` (gate `app.privacy.remote_catalogs.enabled`).
- **Beneficio:** Extensiones más robustas/accesibles y menos estados inconsistentes; validaciones de seguridad de plugins (rangos, argumentos, imports ZIP).
- **Dependencias:** Aplicar de forma selectiva; algunos (305ef00d7c) asumen estructura de plugins de #28717 → diferir con F-01; el resto puede ir sobre Extensions actual; preservar gate de catálogos remotos y autorización `skill.*`; locales 19+es-MX.
- **Riesgo:** Bajo por commit; medio por conflictos con `ExtensionsLayout`/`MarketplacePage` CHATSY y por `305ef00d7c` (33 archivos, cambio de lugar de gestión de agentes); `cdd5b60aa3`/`c4e88e016a` son validaciones de seguridad/robustez (revisar tests); no romper flujos locales sin red.
- **Portabilidad:** Sin datos nuevos relevantes; cambios en plugin-sdk deben respetar contratos de plugins instalados; sin deps.
- **Compatibilidad TASTE/Vault:** Sin impacto; no abrir catálogos remotos ni credenciales; las operaciones `skill.*` siguen pasando por el gate autorizado.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** M (por lotes) · **Prioridad:** P2/P3 · **Recomendación:** `ADAPT`.

### F-04 — Frontera de catálogos remotos/consentimiento, marca CHATSY y base de futuro CHATSY SKILLS
- **Subsistema:** F — SKILLS · política/privacidad/marca.
- **Descripción:** CHATSY mantiene deliberadamente los catálogos remotos desactivados por defecto (`app.privacy.remote_catalogs.enabled = false`) y autorización explícita en IPC `skill.*`; no incorpora el marketplace/catálogo oficial CherryHQ, CherryIN ni URLs `raw.githubusercontent.com/CherryHQ` (prohibidas por `check-chatsy-artifacts.mjs`). Un futuro “CHATSY SKILLS” debería reutilizar `packages/plugin-sdk`/catálogo integrado tras adaptar F-01 y firmar/operar su propio canal, sin depender de CherryHQ.
- **Estado upstream:** Upstream tiene marketplace/catálogo oficial y (en #28717) reorganiza skills integradas visibles; F-03/G-05 de herramientas; no existe CHATSY SKILLS upstream.
- **Estado CHATSY:** Presente la política CHATSY en `src/main/ipc/handlers/skill.ts`, `docs/chatsy/MISSION_026_V040_RELEASE_REPORT.md`, `scripts/chatsy/check-chatsy-artifacts.mjs` (`FORBIDDEN_TOKENS`), `scripts/chatsy/check-chatsy-artifacts`/branding; no hay programa CHATSY SKILLS implementado (solo `packages/plugin-sdk`, `plugin-cli`, `plugins/vcs`, `plugins/github` y skills/resources base).
- **Archivos/commits:** CHATSY `src/main/ipc/handlers/skill.ts`, `src/renderer/pages/extensions/ExtensionsSourcesPage.tsx`, `scripts/chatsy/check-chatsy-artifacts.mjs`, `resources/skills/*`, `packages/plugin-sdk/*`; upstream `12e8e56095` (nuevos skills/recursos), `f302386e44`/`8d507bd20b` (catálogo firmado).
- **Evidencia:** `src/main/ipc/handlers/skill.ts:21` (gate remoto); `MISSION_026_V040_RELEASE_REPORT.md` §3 (“Extensions Center… consentimiento explícito”); `check-chatsy-artifacts.mjs` (tokens prohibidos); `git show --name-only 12e8e56095 | grep resources/skills`.
- **Beneficio:** Privacidad y control del usuario; evita dependencia de infraestructura CherryHQ y cumple marca/portabilidad; prepara una futura distribución CHATSY SKILLS propia.
- **Dependencias:** No adoptar F-02/F-01 literalmente; cualquier CHATSY SKILLS futuro requiere F-01 adaptado, firma propia, consentimiento explícito, revisión legal y pruebas; mantener `skill.*` gate.
- **Riesgo:** Si se importara marketplace/catálogo/tokens CherryHQ se rompería `chatsy:artifacts:check`, la política de privacidad y la independencia; los nuevos skills `cherry-*` de #28717 deben revisarse si se adoptan (nombres visibles/marca) y traducirse si aplica.
- **Portabilidad:** Sin red por defecto; la UI de fuentes debe seguir funcionando offline; el catálogo remoto no puede ser requisito de arranque; firmas/URLs propias quedarían fuera de esta misión.
- **Compatibilidad TASTE/Vault:** Sin impacto; no mezclar SKILLS con TASTE ni credenciales Vault; las herramientas de skills no deben recibir DEK/secretos.
- **Licencia:** Código CHATSY/upstream; un futuro catálogo CHATSY debe cumplir licencias de plugins de terceros; no redistribuir marca CherryHQ.
- **Esfuerzo:** 0 (preservar) / XL si se diseña CHATSY SKILLS · **Prioridad:** P0 · **Recomendación:** `KEEP OURS` (y `DEFER` el futuro CHATSY SKILLS a roadmap).

### F-05 — Licencias MIT y metadatos de publicación de los 34 paquetes runtime
- **Subsistema:** F — SKILLS / H — licencias · paquetes runtime.
- **Descripción:** Upstream prepara 34 paquetes `@cherrystudio/agent-runtime-*` para publicación npm: añade `LICENSE` MIT, `publishConfig`, metadatos y workflows `release-packages.yml`/`.changeset/public-agent-runtimes.md` (`48403a5569`; 73 archivos). No cambia comportamiento.
- **Estado upstream:** Presente en v2.2.12; `packages/agent-runtime-pi/LICENSE` MIT; `packages/` upstream tiene 47 archivos LICENSE frente a 11 en CHATSY.
- **Estado CHATSY:** Ausente en su mayoría (11 LICENSE en paquetes); CHATSY no publica sus paquetes a npm; el código es AGPL-3.0-or-later a nivel app, con paquetes MIT/otros según upstream; `chatsy:artifacts:check` exige `LICENSE`, `THIRD_PARTY_NOTICES.md` en ZIP y conserva licencias de dependencias.
- **Archivos/commits:** upstream `48403a5569` (`packages/agent-runtime-*/{LICENSE,package.json}`, `.github/workflows/release-packages.yml`, `package.json`); CHATSY `packages/*`, `scripts/chatsy/check-chatsy-artifacts.mjs`, `THIRD_PARTY_NOTICES.md`.
- **Evidencia:** conteo `packages/**/LICENSE` (11 vs 47); `evidence/package-diff-up-vs-chatsy.txt` (scripts `publishConfig` no relevantes); `git show --stat 48403a5569`.
- **Beneficio:** Claridad de licencias y cumplimiento si CHATSY empaqueta/redistribuye paquetes runtime; no necesario para el binario actual.
- **Dependencias:** Revisión legal de SPDX/licencias de cada paquete (MIT vs AGPL app), conservar avisos de terceros; no importar workflows de publicación Cherry; coordinar con H-10/H-08.
- **Riesgo:** Bajo; un metadata incorrecto podría declarar licencia equivocada; no publicar paquetes en npm; no cambiar `license` del proyecto APP.
- **Portabilidad:** No afecta runtime; puede aumentar tamaño mínimo de paquetes; no deps.
- **Compatibilidad TASTE/Vault:** Sin impacto.
- **Licencia:** MIT en paquetes runtime upstream; CHATSY debe verificar compatibilidad y preservar AGPL de la app.
- **Esfuerzo:** S · **Prioridad:** P3 · **Recomendación:** `ADAPT` (opcional; solo archivos LICENSE/metadatos revisados, sin workflows de publicación).

---

## G. ARTIFACTS / documentos / preview

### G-01 — Núcleo de Artefactos, reportes y HTML artifacts
- **Subsistema:** G — ARTIFACTS.
- **Descripción:** CHATSY y upstream comparten el subsistema de artefactos heredado de v2.2.10: `ArtifactService`, schema/migración `0042_agent_history_artifacts_and_mcp.sql`, `ArtifactBackfillService`, herramientas MCP `cherryReportArtifacts`/`registerArtifactTools`, render HTML artifacts (`HtmlArtifactView`, `HtmlArtifactsCard`, `HtmlArtifactsPopup`, `HtmlArtifactPreviewSurface`, `StandaloneHtmlArtifactRenderer`), Gen UI y acciones de copiar/exportar/guardar.
- **Estado upstream:** Presente; v2.2.12 solo mueve instrucciones/herramientas de artefactos bajo plugins integrados (`registerArtifactTools.ts`, `services/plugins/builtin/files/artifactReportingInstructions.ts`) y hace ajustes menores de tooltip/padding en HTML popup/view; no hay reescritura del núcleo.
- **Estado CHATSY:** Presente en `src/main/data/services/ArtifactService.ts`, `src/main/ai/agents/prompt/artifactReportingInstructions.ts` (ruta propia), `src/main/ai/mcp/servers/cherryReportArtifacts.ts`, `src/main/utils/htmlArtifactRequest.ts`, `src/renderer/components/CodeBlockView/*`, `HtmlArtifact*`; diff CHATSY↔v2.2.12 solo muestra cambios de reubicación/instrucciones y tooltips/padding (5 archivos); no hay divergencia funcional del núcleo.
- **Archivos/commits:** CHATSY/upstream `src/main/data/services/ArtifactService.ts`, `src/main/ai/mcp/servers/cherryReportArtifacts.ts`, `src/renderer/components/CodeBlockView/*`, `src/renderer/components/chat/HtmlArtifact*`; upstream `12e8e56095` (reubicación), `65ab824258`/`3293adc033` (tooltips/padding); CHATSY `src/main/ai/agents/prompt/artifactReportingInstructions.ts` propio.
- **Evidencia:** `git diff --stat ef8079..947ccd -- src/main/data/services/ArtifactService.ts ... HtmlArtifact*` (5 archivos, solo instrucciones/HTML UI); `git ls-files` de artifacts en ambos; `evidence/chatsy-diff-names.txt`; `MISSION_026` no reporta cambios de artifacts.
- **Beneficio:** Base sólida ya disponible: informes, HTML preview, exportación y persistencia de artefactos sin trabajo adicional.
- **Dependencias:** Si se adopta F-01/G-05 cambian las rutas de instrucciones/herramientas; hasta entonces mantener `artifactReportingInstructions.ts` actual y nombres de tools; no romper `ArtifactBackfillService` ni el schema 0042.
- **Riesgo:** Bajo si se preserva; riesgo si se importa #28717 literal (herramientas/instrucciones movidas, nombres `mcp__files__*` vs CHATSY `mcp__cherry-tools__*`).
- **Portabilidad:** Artefactos y DB en `chatsy-data` (SQLite/archivos); sin cambio; `htmlArtifactRequest` debe mantener seguridad de URLs/HTML.
- **Compatibilidad TASTE/Vault:** Sin impacto; los artefactos no deben incluir credenciales Vault ni evidencia TASTE no autorizada.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** 0 (preservar) · **Prioridad:** P0 · **Recomendación:** `ALREADY PRESENT`.

### G-02 — Centrado de imagen en preview (`packages/file-preview`)
- **Subsistema:** G — ARTIFACTS · file preview.
- **Descripción:** Corrige el centrado de imágenes en el viewport del preview (dejaba de estirarse a la altura de la imagen sin escalar) con layout/estilos y prueba de navegador; incluido en el backport `#29978`.
- **Estado upstream:** Presente (`679f23f717`: `packages/file-preview/src/FilePreviewLayout.tsx`, `plugins/image/ImageFilePreview.tsx`, tests browser + harness).
- **Estado CHATSY:** Ausente; `packages/file-preview` de v2.2.10 con diff de 4+2+20 líneas/test frente a upstream.
- **Archivos/commits:** upstream `679f23f717` (parte `packages/file-preview`); CHATSY `packages/file-preview/src/FilePreviewLayout.tsx`, `ImageFilePreview.tsx`.
- **Evidencia:** `git diff --stat ef8079..947ccd -- packages/file-preview` (9 archivos, 220 inserciones); `git show --stat 679f23f717`.
- **Beneficio:** Visualización correcta de imágenes en preview; mejora de UX y consistencia de layout.
- **Dependencias:** Independiente de la migración 0066 del mismo backport; solo paquete `file-preview` + test browser; sin deps nuevas.
- **Riesgo:** Muy bajo; cambio aislado de layout/imagen; probar tamaños/zoom/pan.
- **Portabilidad:** Sin impacto de datos ni rutas; solo renderer.
- **Compatibilidad TASTE/Vault:** Sin impacto.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** XS · **Prioridad:** P2 · **Recomendación:** `ADOPT` (aplicar por separado de B-10/H-04).

### G-03 — Documentos/Office, lectura visual y guarda de PDF en Claude Code
- **Subsistema:** G — ARTIFACTS / documentos/visión.
- **Descripción:** CHATSY ya soporta procesamiento local/MinerU de PDF/DOCX/XLSX/PPTX/HTML y skill `office-transform`, más la guarda `supportsDocuments` en Claude Code (`U05-02`) que deniega `Read` de PDFs en rutas sin soporte y sugiere `mcp__cherry-tools__to_markdown` (nombre real CHATSY, distinto del `mcp__files__to_markdown` upstream). Upstream v2.2.12 no añade nuevos formatos/visualización fuera de D-02 (OCR/ASR/TTS) y el cambio de nombre de tools por plugins.
- **Estado upstream:** Presente base v2.2.10 + `974c3876b3` (U05-02) y reubicación de herramientas en #28717; sin nuevos formatos de documento en la ventana.
- **Estado CHATSY:** Adaptado: `372f57adb1` (`U05-02`) integrado, con divergencia deliberada de nombre de tool `mcp__cherry-tools__to_markdown` (documentada en `CS-DEV-005_UPSTREAM_ADAPTATION.md`); `fileProcessing/{processors/localDocument,openMineru}`, `legacyXls`, `resources/skills/office-transform` presentes; `P05` bug de tabs muertas `f98f56fcfa` ya integrado.
- **Archivos/commits:** CHATSY `src/main/ai/runtime/claudeCode/{agentSessionWarmup,guardRules,hooks,settingsBuilder}.ts`, `src/main/ai/toolApproval/toolGuards.ts`, `src/main/features/fileProcessing/**`, `resources/skills/office-transform`; commits `372f57adb1`, `f98f56fcfa`; upstream `974c3876b3`, `fec9ef835e`.
- **Evidencia:** `docs/agent-reports/extra/CS-DEV-005_UPSTREAM_ADAPTATION.md` (matriz U05-01/02, pruebas 4 archivos/649 passed; divergencia tool name); `git grep supportsDocuments` en Claude Code CHATSY; grep de `src/main/features/fileProcessing/processors/{localDocument,openMineru}` y `office-transform`.
- **Beneficio:** Documentos multi-formato y lectura de PDF controlada sin errores 400 en Claude Code; preserva tool real de CHATSY.
- **Dependencias:** No renombrar herramientas ni migrar `office-transform`/instrucciones hasta F-01 adaptado; si se adopta #28717, mapear todas las referencias a `mcp__cherry-tools__to_markdown`/`to_markdown`; no toca CDP/Playwright.
- **Riesgo:** Bajo (ya integrado); riesgo de regresión si un cherry-pick de F-01/G-05 cambia nombres de tools/guardas; no repara transcripts ya contaminados (límite upstream).
- **Portabilidad:** Procesamiento local/documentos en `chatsy-data`; sin nuevos deps por U05; PDFs/Office no salen del equipo salvo proveedor elegido; respetar límites de tamaño/rutas.
- **Compatibilidad TASTE/Vault:** Sin impacto; documentos/artefactos no deben exponer secretos; TASTE no indexa documentos automáticamente.
- **Licencia:** Código upstream/CHATSY; parsers existentes (MinerU/mammoth/pdfjs/etc.) con sus avisos; sin nuevos componentes.
- **Esfuerzo:** 0 (preservar; divergencia de nombre documentada) · **Prioridad:** P0 · **Recomendación:** `ALREADY PRESENT` / `KEEP OURS` para el nombre `mcp__cherry-tools__to_markdown`.

### G-04 — Fallback de `rehype-harden-markdown` cuando `harden` devuelve `undefined`
- **Subsistema:** G — ARTIFACTS / render Markdown/HTML · seguridad de render.
- **Descripción:** Algunos transformers `harden` mutan en sitio y devuelven `undefined`; el plugin asumía retorno `Root` y podía romper el render/visita. Upstream hace `const result = harden(tree, file) ?? tree` y amplía tipos/tests (`#29720`).
- **Estado upstream:** Presente (`7c10a36001`; `packages/ui/src/components/composites/markdown/plugins/rehype-harden-markdown.ts` + tests).
- **Estado CHATSY:** Ausente: `const result = harden(tree, file)` sin fallback y tipo `Root`; `packages/ui` versión v2.2.10. Diff CHATSY↔upstream exactamente 2 hunks.
- **Archivos/commits:** upstream `7c10a36001` (`packages/ui/src/components/composites/markdown/plugins/rehype-harden-markdown.ts`, `markdown/__tests__/rehype-harden-markdown.test.ts`, `AppMarkdown.test.tsx`, `UpgradeReleaseNotes.test.tsx`); CHATSY mismo archivo.
- **Evidencia:** `git diff ef8079..947ccd -- packages/ui/src/components/composites/markdown/plugins/rehype-harden-markdown.ts`; `git show --stat 7c10a36001`.
- **Beneficio:** Evita crash/pérdida de render en Markdown/HTML artifacts si un plugin harden devuelve `undefined`; endurece render de artefactos.
- **Dependencias:** Ninguna; paquete `ui`; tests de Markdown; puede requerir actualizar locales si los tests usan claves nuevas (no en producción).
- **Riesgo:** Muy bajo; cambio de una línea + tipos/tests; no cambia sanitización (solo conserva el árbol mutado).
- **Portabilidad:** Sin impacto; sin deps.
- **Compatibilidad TASTE/Vault:** Sin impacto; no relaja sanitización de HTML/Markdown.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** XS · **Prioridad:** P2 · **Recomendación:** `ADOPT`.

### G-05 — Reubicación de herramientas/instrucciones de artefactos y Gen UI bajo plugins integrados
- **Subsistema:** G — ARTIFACTS / F — SKILLS · arquitectura.
- **Descripción:** `#28717` convierte las herramientas de artefactos, Gen UI, búsqueda web, generación de imágenes y schedules en servidores/pluggins integrados (`registerArtifactTools.ts`, `services/plugins/builtin/files/artifactReportingInstructions.ts`, `genUiServer.ts`, `imageGenerationServer.ts`, `registerWebSearchTools.ts`, `registerSchedules.ts`) y reorganiza instrucciones de reporting.
- **Estado upstream:** Presente (`12e8e56095`; nuevos archivos y eliminación de `src/main/ai/agents/prompt/artifactReportingInstructions.ts`).
- **Estado CHATSY:** Núcleo actual con `src/main/ai/agents/prompt/artifactReportingInstructions.ts` y `cherryReportArtifacts.ts`; sin servidores/plugins integrados ni `registerArtifactTools.ts`; `ArtifactService` y herramientas actuales funcionan.
- **Archivos/commits:** upstream `12e8e56095` (archivos citados); CHATSY `src/main/ai/agents/prompt/artifactReportingInstructions.ts`, `src/main/ai/mcp/servers/cherryReportArtifacts.ts`, `src/main/ai/mcp/servers/register*` actuales.
- **Evidencia:** `git show --name-status 12e8e56095` (A/D de los archivos); `git diff --stat ef8079..947ccd -- ...artifactReportingInstructions.ts registerArtifactTools.ts`; `evidence/schema-build-delta.txt`.
- **Beneficio:** Consistencia de herramientas por agente y gestión de plugins; base para F-01/CHATSY SKILLS; no cambia capacidades actuales de artefactos.
- **Dependencias:** F-01 completo (PluginService/catálogo/migración 0065), H-04, E-09 (aprobación), C-02 (prompt/TASTE), G-03 (nombres de tools); no aplicar aislado sin el resto de la plataforma.
- **Riesgo:** Alto si se aplica suelto: cambia nombres de herramientas/servidores, rutas de instrucciones, prompt builder y aprobaciones; puede romper agentes Claude/Pi y el guard PDF; sin beneficio inmediato si F-01 se difiere.
- **Portabilidad:** Hereda las de F-01 (migración SQL, recursos, plugins); no deps propias.
- **Compatibilidad TASTE/Vault:** Debe preservar TASTE/CS-WORK-003 en prompts; no cambiar almacenamiento de credenciales; Vault en main.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** L (acoplado a F-01) · **Prioridad:** P4 · **Recomendación:** `DEFER`.

---

## H. SEGURIDAD / PORTABILIDAD

### H-01 — Credential Vault propio de CHATSY (CS-FIX-002 y base)
- **Subsistema:** H — SEGURIDAD · credenciales.
- **Descripción:** CHATSY tiene un Credential Vault propio con DEK/clave envuelta, AES-256-GCM con AAD por ámbito, backups atómicos, recuperación con Recovery Key, auto-lock, verificación fail-closed, gestión de secretos de proveedor/preferencias y panel UI; CS-FIX-002 añade recovery key y auto-lock; TASTE usa el Vault como fuente de su TSK.
- **Estado upstream:** No existe equivalente funcional; upstream usa `safeStorage` de Electron en flujos puntuales (`CopilotService`, `ai/mcp/oauth/storage.ts`) y almacenamiento de preferencias/DB para el resto; no tiene Recovery Key ni auto-lock de Vault ni panel CHATSY.
- **Estado CHATSY:** Presente y probado en `ef8079`: `src/main/services/credentials/{credentialVault,credentialVaultService,vaultCore,credentialScopes,preferenceSecrets,providerSecrets}.ts`, `src/main/ipc/handlers/credentialVault.ts`, `src/renderer/.../CredentialVaultPanel.tsx`, tests; commit `2b542c4be6` (v0.4.1) y reportes `CS-FIX-002_IMPLEMENTATION_REPORT.md`, `CS-FIX-002_VAULT_ARCHITECTURE.md`, `CS-FIX-002_VERIFICATION.md`; ruta portable `chatsy-data/credentials/vault.json` + backups.
- **Archivos/commits:** CHATSY citados + `docs/chatsy/CREDENTIAL_VAULT.md`, `docs/agent-reports/extra/CS-FIX-002_*`; upstream ausente.
- **Evidencia:** `docs/chatsy/CREDENTIAL_VAULT.md`; `CS-FIX-002_VERIFICATION.md`; `git show --stat 2b542c4be6` (Vault + recovery key/auto-lock, 18+ archivos y tests 386/162 líneas); grep upstream `safeStorage` limitado a Copilot/OAuth; ausencia de `src/main/services/credentials` en upstream.
- **Beneficio:** Protección fuerte y reversible de credenciales, con recuperación y bloqueo automático; base de TASTE y del modelo ALWAYS PORTABLE; superior al almacenamiento ad hoc upstream.
- **Dependencias:** Ninguna upstream necesaria; cualquier cambio en proveedores/preferencias/secretos (p. ej. nuevos presets, plugins) debe canalizar secretos por Vault/scopes existentes; backups/updater deben preservar `chatsy-data/credentials`; no exponer secretos a renderer/logs.
- **Riesgo:** No reemplazar por `safeStorage`/keychain upstream; regresión si un merge toca `credentialScopes/preferenceSecrets/providerSecrets` o `profile`/backup; probar desbloqueo/recuperación/auto-lock y AAD.
- **Portabilidad:** `chatsy-data/credentials/vault.json` + backups dentro de `chatsy-data`; backup/rollback v2 del updater cubre `chatsy-data`; no requiere admin; no escribe Registro; recuperación por Recovery Key del propietario.
- **Compatibilidad TASTE/Vault:** Total: TASTE depende de `getDekOrThrow`/`isUnlocked`/eventos del Vault; mantener claves/formatos y fail-closed (`TASTE_LOCKED`).
- **Licencia:** Código propio CHATSY (AGPL-3.0-or-later); sin dependencias criptográficas nuevas fuera de las existentes.
- **Esfuerzo:** 0 (preservar) · **Prioridad:** P0 · **Recomendación:** `KEEP OURS`.

### H-02 — Paquete de fixes de seguridad/portabilidad ya adaptado (CS-DEV-001/003/005)
- **Subsistema:** H — SEGURIDAD / PORTABILIDAD.
- **Descripción:** CHATSY ya integra la selección P01/P03/P05 de seguridad y robustez: limpieza de huérfanos solo UUID/contexto limpio (`3a4ad19c20`), evidencia de cierre de terminal (`6bd5b6fa35`, `a4f705db29`), validación PE firmada (`6cc1e9475a`), watcher EISDIR polling (`d0baf99ea5`), Notes dir boundaries (`0e122d4d1d`), saneo NUL (`8671782cd5`), redacción URL JSON (`19db4afe33`), MCP args `..` (`2f53ef6e34`), node-pty Linux (`a8ccbd843a`), path guard con residual H-03, PDF guard y browser tabs (`f98f56fcfa`, `372f57adb1`), y slice U03-05 Responses (`d9d99c5a20`).
- **Estado upstream:** Todos presentes en v2.2.12 (`93a0fae07b`, `9381b66cc2`/`48b2e3c860`, `ba85505c14`/`4ab7785d55`/`2b777baf5a`, `3316b72275`, `bbfa053a81`+`2527339221` [parcial], `413bf2a21f`, `36948a1ead`, `97bce05bf1`, `43fae00043`, `fec9ef835e`, `974c3876b3`).
- **Estado CHATSY:** Presente en `ef8079` con commits y pruebas reportadas; **excepción residual H-03**: `managedStorageGuard.ts`/`notesDirectory.ts` usan `startsWith` sobre prefijo y no el `path.relative`/`isOutsidePath` de `2527339221`; `0e122d4d1d` cubrió `bbfa` y realpath parcialmente.
- **Archivos/commits:** ver mapeo en `evidence/chatsy-commits-above-ancestor.txt`: `3a4ad19c20`, `6bd5b6fa35`, `a4f705db29`, `6cc1e9475a`, `d0baf99ea5`, `19db4afe33`, `2f53ef6e34`, `8671782cd5`, `a8ccbd843a`, `0e122d4d1d`, `f98f56fcfa`, `372f57adb1`, `d9d99c5a20`; reportes CS-DEV-001/003/005.
- **Evidencia:** `docs/agent-reports/diesel/CS-DEV-001_PORTABLE_SAFETY.md`, `CS-DEV-003_UPSTREAM_ADAPTATION.md`, `CS-DEV-005_UPSTREAM_ADAPTATION.md`; diff CHATSY↔upstream de `managedStorageGuard.ts`/`notesDirectory.ts` muestra residual H-03.
- **Beneficio:** Elimina pérdida de datos/borrados peligrosos, fallos de arranque/spawn y sobre-redacción; base de seguridad ya homologada.
- **Dependencias:** No sobrescribir con upstream; revisar residual H-03; mantener tests de seguridad; al adoptar migraciones/plugins (H-04/F-01) reevaluar `pluginOwnership`/MCP args/redacción.
- **Riesgo:** Bajo (ya integrado); el residual de path guard es bajo pero real; no asumir que todos los fixes upstream de seguridad están presentes (ver H-03/H-04).
- **Portabilidad:** Validado en Windows y dirigido a Linux (U06-05); no cambia lockfile/updater.
- **Compatibilidad TASTE/Vault:** Sin impacto negativo; redacción/NUL protegen también logs Vault/TASTE; no tocar formatos cifrados.
- **Licencia:** Código upstream/adaptaciones; sin deps nuevas.
- **Esfuerzo:** 0 (preservar; H-03 aparte) · **Prioridad:** P0 · **Recomendación:** `ALREADY PRESENT`.

### H-03 — Residual de path boundaries y lote de hardening de seguridad/datos
- **Subsistema:** H — SEGURIDAD · validación de rutas/plugins/descargas/red.
- **Descripción:** (a) Residual U01-05: CHATSY valida Notes/managed storage con `startsWith(prefix)` sobre paths resueltos; upstream añade `isOutsidePath`/`path.relative` (`2527339221`), que cierra alias/case/segmentos residuales. (b) Fixes upstream aún no adaptados: `5db7b71da6` preservar token auth gateway OpenClaw; `60ec0721ea` rechazar `HEAD` como rama de clone; `88b973548d` resolver default branch/upstream con refs Git completas; `a51ce209d1` ignorar claves heredadas en lookup de shortcuts; `4a9a828404` parsear Content-Disposition RFC 5987 con tags de idioma; `ad87847f83` conservar códigos Chromium con dígitos en probes; `71f08143b1`/`cbc8114d8d` Telegram channel setup/draft_id; `cdd5b60aa3` límites de argumentos stdio de plugins; `c4e88e016a` rangos de engine de plugin schemas; `9ea48dca73`/`f5e5d4612f`/`bf4d1633fd` timeouts/stdin de GitHub/VCS. (Algunos también referenciados en F-03/E-09/B-07.)
- **Estado upstream:** Presente en v2.2.12 (commits y archivos citados).
- **Estado CHATSY:** Ausente en su mayoría; todas las rutas destino existen (`src/main/services/notesDirectory.ts`, `src/main/services/file/utils/managedStorageGuard.ts`, `OpenClawService.ts`, `plugins/vcs/*`, `plugins/github/*`, `src/shared/utils/shortcut.ts`, `src/main/utils/downloadAsBase64.ts`, `src/main/services/network/probes.ts`, `src/main/ai/channels/adapters/telegram/TelegramAdapter.ts`, `packages/plugin-sdk`). La evaluación DIESEL no cubrió este lote; `252733` residual se verificó en esta auditoría.
- **Archivos/commits:** upstream `2527339221`, `5db7b71da6`, `60ec0721ea`, `88b973548d`, `a51ce209d1`, `4a9a828404`, `ad87847f83`, `71f08143b1`, `cbc8114d8d`, `cdd5b60aa3`, `c4e88e016a`, `9ea48dca73`, `f5e5d4612f`, `bf4d1633fd`; CHATSY archivos equivalentes.
- **Evidencia:** `git diff ef8079..947ccd -- src/main/services/notesDirectory.ts src/main/services/file/utils/managedStorageGuard.ts` (diferencia `isOutsidePath`); `evidence/upstream-commit-catalog.tsv`; `git show --stat` de los commits; `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` U01-05.
- **Beneficio:** Cierra bypass de validación de Notes, evita pérdida de auth OpenClaw, endurece validación Git/shortcuts/descargas/red y elimina crashes en canales/plugins; bajo coste.
- **Dependencias:** Tests focalizados por módulo; `71f08143b1` requiere revisar `electron.vite.config.ts`/empaquetado de Telegram (CHATSY usa build custom `run-electron-vite.mjs`); plugins/vcs/github no tienen cambios CHATSY (bajo conflicto); no aplicar junto con cambios grandes de plugins sin revisar; `c4e88`/`cdd5b6` pueden depender de versiones plugin-sdk (CHATSY base compatible).
- **Riesgo:** Bajo-medio: validaciones más estrictas pueden rechazar entradas antes aceptadas (deseado); Telegram config toca build/vite (verificar no romper ZIP portable); `a51ce` cambia lookup de shortcuts (probar atajos con claves como `constructor`); `4a9a` parsing de archivos (probar nombres Unicode/RFC5987); OpenClaw token debe preservar auth existente (probar restart/sync).
- **Portabilidad:** Sin nuevas deps/rutas; Telegram fix puede afectar bundle/empaquetado → validar `chatsy:artifacts:check`/build portable; `ad87847`/`4a9a` puros; `a51ce` compartido.
- **Compatibilidad TASTE/Vault:** Sin impacto; no tocar secretos/DEK; OpenClaw/Telegram no deben almacenar tokens fuera de su storage/Vault existente; shortcuts no exponen secretos.
- **Licencia:** Código upstream del proyecto; sin deps nuevas.
- **Esfuerzo:** S–M (por lotes) · **Prioridad:** P1 (residual path guard + fixes puros), P2 resto · **Recomendación:** `ADAPT`/`ADOPT` (separar commits; no un único cherry-pick).

### H-04 — Secuenciación de migraciones/schema upstream (0065 y 0066)
- **Subsistema:** H — PORTABILIDAD · base de datos.
- **Descripción:** Upstream v2.2.12 tiene migraciones `0065_plugin_ownership.sql` (crea `mcp_tool`/`plugin`, altera `mcp_server` con `is_session`, migra/limpia tablas de plugins, elimina columnas `disabled_tools`, `disabled_auto_approve_tools`, `source_plugin_id`, reconstruye `plugin_component/installation/entity_state/kv/secret`, drop `agent_global_skill.source_plugin_id`) y `0066_agent_session_message_pos_index.sql` (índice parcial `agent_session_message(session_id,pos) WHERE pos IS NOT NULL`). CHATSY head actual es `0064_agent_session_completed_at.sql` (0..64 válido); no existen 0065/0066.
- **Estado upstream:** Presente en v2.2.12 (0065 de #28717; 0066 de #29978).
- **Estado CHATSY:** Ausente; `migrations/sqlite-drizzle` y `meta/_journal.json`/snapshots de CHATSY terminan en 0064; `db:migrations:check` se documenta como `0..64` válido; DB portable `chatsy-data/profile/cherrystudio.sqlite`.
- **Archivos/commits:** upstream `12e8e56095` (`0065_plugin_ownership.sql`, `meta/0065_snapshot.json`) y `679f23f717` (`0066_agent_session_message_pos_index.sql`, `meta/0066_snapshot.json`, `_journal.json`); CHATSY `migrations/sqlite-drizzle/*`, `scripts/chatsy/check-chatsy-artifacts` no aplica, `db:migrations:check`, tests Vault/portable.
- **Evidencia:** `evidence/schema-build-delta.txt`; contenido SQL leído; `migrations/sqlite-drizzle` listados CHATSY (hasta 0064) y upstream (0066); `MISSION_026_V040_RELEASE_REPORT.md` (`db:migrations:check OK 0..64`; migración sintética v0.3.1→v0.4.0).
- **Beneficio:** Permite adopciones futuras (B-10 #29978 y F-01) con integridad de datos; sin las migraciones correspondientes, copiar código que las espera rompe el arranque/BD.
- **Dependencias:** **Asignación de números**: si solo se adopta B-10, renumerar 0066→0065 CHATSY; si también F-01, renumerar 0065→0065/0066 secuencial; regenerar snapshots/journal con Drizzle (no copiar snapshot 9.5k líneas ciegamente); ejecutar `db:migrations:check` y migración sintética desde v0.4.1; backup/rollback/updater; probar DB existente con plugin/kv/entity rows; no mezclar 0065 destructivo sin F-01.
- **Riesgo:** Alto: 0065 hace `DROP COLUMN`/recreación de tablas y limpieza de datos de plugin (`DELETE ... NOT IN plugin`); una renumeración/orden incorrecto o snapshot desincronizado puede corromper/no arrancar; 0066 índice parcial requiere schema `agentSessionMessage.pos` actualizado; no ejecutar en perfiles reales sin backup.
- **Portabilidad:** Afecta directamente la DB portable y backups/rollback; migraciones one-way requieren probar rollback de app a v0.4.1 (tolerancia de tablas/columnas nuevas) y no perder datos; `chatsy-data` en USB con SQLite/WAL/SHM debe cerrarse coordinadamente (updater).
- **Compatibilidad TASTE/Vault:** Vault/Taste no viven en `cherrystudio.sqlite`; no deben verse afectados; las migraciones no deben tocar `chatsy-data/credentials`/`taste`; el backup integral cubre todo.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** M (por migración, con pruebas de datos) · **Prioridad:** P2 (gate obligatorio de B-10/F-01) · **Recomendación:** `ADAPT`.

### H-05 — Dependencias y servicios propietarios/comerciales (límite de independencia)
- **Subsistema:** H — SEGURIDAD / PORTABILIDAD · dependencias y servicios.
- **Descripción:** Upstream mantiene `@cherryinternal/accounts-portal 0.3.1` (devDependency privada), sube `@cherrystudio/analytics-client` a 2.0.0, y contiene onboarding/telemetría/cloud/relay; CHATSY eliminó `@cherryinternal/accounts-portal`, deshabilitó Cherry Cloud/CherryAI, `ProviderRegistryUpdaterService` y workflows; `chatsy:artifacts:check` prohíbe tokens cloud/accounts-portal y URLs CherryHQ.
- **Estado upstream:** Presente; build upstream requiere acceso al paquete privado/registro Cherry (o lockfile ya resuelto); analytics v2 y endpoints IP/geo.
- **Estado CHATSY:** Bloqueado por diseño: `@cherryinternal/accounts-portal` ausente en `package.json`/workspace/lockfile; `CHERRY_FLASH_FEASIBILITY`/MISSION_026 documentan retirada de dependencias propietarias; `scripts/chatsy/check-chatsy-artifacts.mjs` falla si aparecen tokens; tests `cherryCloudIsolation.test.ts` (9 tests según docs) y `config.test.ts` esperan `ModelUnavailableError`.
- **Archivos/commits:** upstream `package.json` (`@cherryinternal/accounts-portal`, `@cherrystudio/analytics-client 2.0.0`), commits cloud/onboarding (`a8837dd437`, `38c8372ee1`, `48074d0fcb`, `5da44b4d6a`, `1a9030d8e2`, `b8b9b084ab`); CHATSY `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `scripts/chatsy/check-chatsy-artifacts.mjs`, `docs/chatsy/IDENTITY.md`, `PROVIDERS_VALIDATION.md`.
- **Evidencia:** `evidence/package-diff-up-vs-chatsy.txt` (accounts-portal solo UP); `evidence/chatsy-diff-names.txt`; `scripts/chatsy/check-chatsy-artifacts.mjs` (`FORBIDDEN_TOKENS`); `docs/chatsy/IDENTITY.md` (v0.1.2 retiró accounts-portal/Cloud); `MISSION_026_V040_RELEASE_REPORT.md` §3.
- **Beneficio:** Independencia real, build reproducible/offline y ausencia de cuentas/telemetría propietaria; cumple principios `INDEPENDENT CORE`, provider-agnostic y sin CherryIN/Flash/Cloud.
- **Dependencias:** Mantener exclusión en `package.json`/lockfile; cualquier dependencia nueva de features upstream (p. ej. librerías) debe auditarse contra esta lista y `check-chatsy-artifacts`; OpenRouter/CHATSY HOME no requieren estos paquetes.
- **Riesgo:** Alto si se importa `package.json`/lockfile upstream: build falla por paquete privado, se reintroducen cloud/tracking y se rompe el checker de artefactos/política; no usar atajos de resolución.
- **Portabilidad:** Paquete privado no resoluble en entorno offline/USB; analytics/endpoints externos añaden red no deseada; mantener build autocontenido.
- **Compatibilidad TASTE/Vault:** Protege TASTE/Vault de dependencias externas; cualquier sync futura TASTE no debe basarse en estos paquetes.
- **Licencia:** `@cherryinternal/accounts-portal` propietario/no redistribuible; analytics/upstream con licencias propias; no incluir.
- **Esfuerzo:** 0 (excluido) · **Prioridad:** P0 · **Recomendación:** `REJECT`.

### H-06 — Tren de dependencias/parches/toolchain upstream
- **Subsistema:** H — PORTABILIDAD · dependencias y build.
- **Descripción:** Upstream mueve de forma acoplada: SDK AI (`@ai-sdk/anthropic 3.0.150`, `openai 3.0.150`, `openai-compatible 2.0.96`, `google 3.0.156`, `groq 3.0.86`, `mistral 3.0.86`, `xai 3.0.156`, `deepseek 2.0.84`, `azure 3.0.162`, `google-vertex 4.0.249`, etc.), `@anthropic-ai/claude-agent-sdk 0.3.355` + parche regenerado, `@mlx-node/* 0.0.38`, `@vercel/ai-sdk-openai-websocket-fetch`, `immutable`, `libnpmpack`, `tla`, `xz-decompress`, TypeScript 7.1.2/tsrs 7.1.0, `oxlint-tsgolint` reemplazado por `tsrs-lint`, overrides/patches y lockfile; scripts `packages:build`/`build` y `dotenv` varían.
- **Estado upstream:** Presente en v2.2.12; `pnpm-workspace.yaml`/lockfile cambian ampliamente; se eliminan/renombran parches y `packageExtensions` de TS 7.1.1-rc.
- **Estado CHATSY:** Pins actuales v2.2.10 (SDK 0.3.350, `@ai-sdk/openai 3.0.149`, `google 3.0.146`, etc.), `@typescript/native 7.1.1-rc`, `tsrs 0.25.0-ts7.1.0-beta`, `fflate 0.8.3`; scripts CHATSY propios (`run-electron-vite.mjs`, `chatsy:*`, `--publish never`, `packages:build` sin `build:agent-runtimes`); DIESEL y CS-DEV acordaron no actualizar dependencias/lockfile en las adaptaciones previas.
- **Archivos/commits:** upstream `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `patches/*`, commits `68383b660b`/`d6b540da93`/`8df00446e9`/`5f1a208449`/`6dfc997a3b`/`e9506bde77` y backports; CHATSY `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `patches/*`, `scripts/chatsy/*`.
- **Evidencia:** `evidence/package-diff-up-vs-chatsy.txt` (6 diffs deps, 24 devDeps, scripts); `git diff 31451eff..947ccd -- pnpm-workspace.yaml`; `docs/agent-reports/diesel/CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` §6 (“no se adoptan bumps por arrastre”).
- **Beneficio:** Actualizaciones de seguridad/compatibilidad de SDK y toolchain; prerequisito de B-02/D-04/E-03/F-02 si se adoptan.
- **Dependencias:** Un tren único de dependencias/parches con pruebas completas, build portable reproducible, lockfile verificado, licencias/avisos; separar de cambios funcionales; no mezclar con `@cherryinternal/accounts-portal` (H-05); coordinar B-02/D-04/E-03.
- **Riesgo:** Muy alto: cualquier bump de AI SDK/parches puede romper proveedores, streaming, tool calls y build; `@mlx-node` cambia binarios; TS/tsrs-cambio afecta typecheck/lint; nuevos paquetes npm aumentan superficie de licencias/seguridad; lockfile CHATSY diverge de upstream.
- **Portabilidad:** `pnpm install --frozen-lockfile` offline/reproducible; nuevos paquetes nativos/plataformas; `electron-builder`/before-pack/asarUnpack; no cambiar `--publish never`; validar Windows x64 y empaquetado ZIP; `fflate` no retirar sin motivo.
- **Compatibilidad TASTE/Vault:** Sin impacto esperado si se aísla; los parches SDK no deben alterar redacción/logging ni almacenamiento; mantener política de no telemetría/cloud.
- **Licencia:** Verificar licencias de cada dependencia/versión; `@mlx-node`/bridge Ryzen pendientes; conservar LICENSE/NOTICE (H-08).
- **Esfuerzo:** XL · **Prioridad:** P4 · **Recomendación:** `DEFER` (tren separado con gates de build/portabilidad; no por arrastre).

### H-07 — Nuevas rutas upstream y compatibilidad con ALWAYS PORTABLE / preboot CHATSY
- **Subsistema:** H — PORTABILIDAD · rutas y preboot.
- **Descripción:** Upstream añade claves `feature.ffmpeg.binary`, `feature.llama_server.binary`, `feature.llm.models` en `src/main/core/paths/pathRegistry.ts` (derivadas de `appUserDataToolchain`/`appUserDataRuntime`); CHATSY tiene un preboot portable propio (`PORTABLE_PATHS`, `chatsy-portable.json`, `chatsy-data/{profile,home,config,credentials,logs,temp,backups,crashDumps}`, `portableStorage.ts`, `portableTrayRestore.ts`, `updaterGate.ts`, `userDataLocation.ts`) ausente upstream; `chatsy-data` redirige `userData`/`sessionData`/`temp`/`crashDumps`. Las nuevas features D-02/E-03/F-01 escribirían en esas rutas.
- **Estado upstream:** Presente path keys y layout estándar Cherry; no conoce `chatsy-portable.json`/`chatsy-data`; no tiene migración de reubicación de carpeta portable (ni upstream ni CHATSY).
- **Estado CHATSY:** `pathRegistry.ts` no define las tres claves nuevas; `scripts/chatsy/check-chatsy-artifacts.mjs`/`portableLayout.test.ts`/`portableStorage.ts` exigen estructura; `PORTABLE_PATHS` redirige Electron y `CHATSY_HOME`; `appUserDataToolchain`/`Runtime` cuelgan de `appUserData` (verificar en implementación) → nuevas rutas quedarían dentro de `chatsy-data` si se añaden correctamente.
- **Archivos/commits:** upstream `e9506bde77`/`8d3ced8d9d`/`636418f98d` (`src/main/core/paths/pathRegistry.ts`), `docs/dev/references/ai/local-models.md`; CHATSY `src/main/core/paths/{constants,pathRegistry}.ts`, `src/main/core/preboot/{portableStorage,portableTrayRestore,updaterGate,userDataLocation}.ts`, `scripts/chatsy/check-chatsy-artifacts.mjs`, `src/main/core/paths/__tests__/*`.
- **Evidencia:** `evidence/schema-build-delta.txt` (`feature.ffmpeg.binary`/`llama_server`/`llm.models`, `chatsy_has_new_path_keys=False`); `git diff --stat ef8079..947ccd -- src/main/core/paths src/main/core/preboot` (remociones masivas de archivos CHATSY en diff contra upstream); lectura de `constants.ts`/`portableStorage.ts`.
- **Beneficio:** Adoptar D-02/E-03/F-01 sin romper el layout portable; mantiene datos/binarios/modelos junto al ejecutable y backup/rollback.
- **Dependencias:** Solo necesario si se adoptan D-02/D-03/D-04/E-03/F-01; añadir claves a `PathKey`/`pathRegistry` y pruebas `portableLayout`/`userDataLocation`; actualizar `scripts/chatsy/build-portable-zip.mjs`/`check-chatsy-artifacts` si hay nuevos recursos; no importar `constants.ts`/preboot upstream.
- **Riesgo:** Medio-alto: un merge de paths/preboot upstream puede borrar/reemplazar la redirección portable y hacer que la app escriba en `%APPDATA%`/`~/.config` o Registro; modelos/binarios grandes en USB; cambio de letra de unidad/carpeta portable no resuelto; nuevos archivos deben entrar en backup/rollback del updater.
- **Portabilidad:** Núcleo de ALWAYS PORTABLE: validar que `feature.llm.models`, `feature.llama_server.binary`, `feature.ffmpeg.binary` resuelven dentro de `chatsy-data/profile`/toolchain; no escribir en Registro/admin; tamaño/disponibilidad de espacio; probar ejecución desde carpeta con espacios/Unicode y (si aplica) unidad distinta; sin auto-update.
- **Compatibilidad TASTE/Vault:** No mover/duplicar Vault/Taste; asegurar que la nueva estructura de backup/rollback cubre TASTE/Vault/credenciales/modelos; no exponer rutas absolutas en logs/export.
- **Licencia:** Código upstream del proyecto; sin deps.
- **Esfuerzo:** M · **Prioridad:** P3/P4 (condicional) · **Recomendación:** `ADAPT` (gate obligatorio antes de cualquier feature que use esas rutas; nunca merge literal de `pathRegistry`/preboot).

### H-08 — Empaquetado, updater, marca y avisos legales (KEEP OURS)
- **Subsistema:** H — PORTABILIDAD · build/distribución.
- **Descripción:** Upstream produce NSIS + portable Cherry Studio (`appId com.kangfenmao.CherryStudio`, `productName Cherry Studio`, guid NSIS, `verifyUpdateCodeSignature: false`, `publish` release workflows, `release-history.json`, excluye LICENSE/NOTICE/README/CHANGELOG de `files`); CHATSY produce exclusivamente ZIP portable autocontenido (`appId com.chatsy.studio`, `productName CHATSY STUDIO`, `win.target: dir`, `--publish never`, `chatsy-portable.json`, `chatsy-data`, sin NSIS/SFX/Registro, updater nativo Ed25519 deshabilitado `CHATSY_APP_UPDATES_ENABLED=false`, `resources/cherry-studio/**` excluido, LICENSE/THIRD_PARTY_NOTICES conservados, 19 recursos/firma `NotSigned`, `chatsy:artifacts:check` 14 tokens prohibidos).
- **Estado upstream:** Presente con configuración Cherry/NSIS/portable y auto-update; cambios de `electron-builder.yml` en v2.2.12 (release notes, extraResources, exclusiones).
- **Estado CHATSY:** Presente y debe preservarse; `evidence/electron-builder-diff.txt` muestra divergencias de identidad/targets/exclusiones; `docs/chatsy/PORTABLE_ARCHITECTURE.md`, `IDENTITY.md`, `NATIVE_UPDATER_*`, `SIGNING_AND_KEY_MANAGEMENT.md`.
- **Archivos/commits:** upstream `electron-builder.yml`, workflows `.github/workflows/*`, `scripts/release/*`; CHATSY `electron-builder.yml`, `scripts/chatsy/build-portable-zip.mjs`, `scripts/chatsy/check-chatsy-artifacts.mjs`, `scripts/chatsy/generate-branding-assets.mjs`, `src/main/updater/*`, `src/main/services/{AppUpdaterService,PortableUpdateService}.ts`, `resources/chatsy-branding/*`, `CHATSY_APP_UPDATES_ENABLED` en `src/shared/utils/constants.ts`.
- **Evidencia:** `evidence/electron-builder-diff.txt` (appId/productName/targets/NSIS/verifyUpdateCodeSignature/exclusión LICENSE/cherry-studio); `docs/chatsy/PORTABLE_ARCHITECTURE.md`, `CREDENTIAL_VAULT.md`; `scripts/chatsy/check-chatsy-artifacts.mjs`; `MISSION_026_V040_RELEASE_REPORT.md` (ZIP 0.4.0, artefactos 0.4.1).
- **Beneficio:** Distribución portable autocontenida sin admin/Registro, control de actualización propio, marca CHATSY y cumplimiento de avisos; rechazo de NSIS/auto-update Cherry.
- **Dependencias:** Cualquier feature upstream que añada recursos/binarios/deps debe pasar `chatsy:artifacts:check`, `chatsy:branding:check`, `chatsy:version:check`, `chatsy:i18n:check`, build portable; no adoptar `electron-builder.yml`/workflows upstream; si se añaden libs, conservar LICENSE/NOTICE (CHATSY los mantiene; upstream los excluye).
- **Riesgo:** Alto si se copia electron-builder/updater upstream: reintroduce instalador NSIS/Registro, auto-update no controlado, marca Cherry, exclusión de licencias, o rompe el checker de artefactos; nuevos binarios aumentan tamaño/falsos positivos antivirus; mantener firma Authenticode pendiente (A-02) sin inventar.
- **Portabilidad:** Define el contrato ALWAYS PORTABLE; no tocar `appId`, protocolo `chatsy://`, `chatsy-portable.json`, `chatsy-data`, `publish: []`, `--publish never`, updater deshabilitado; validar ZIP/hashes/manifiesto.
- **Compatibilidad TASTE/Vault:** El backup/rollback/updater debe cubrir `chatsy-data/profile` (TASTE/DB) y `chatsy-data/credentials` (Vault); no empaquetar `resources/cherry-studio`/secretos; `chatsy:artifacts:check` protege tokens cloud.
- **Licencia:** CHATSY AGPL-3.0-or-later, avisos de Electron/Chromium/deps y `THIRD_PARTY_NOTICES.md`; upstream excluye LICENSE en `files` (no copiar); nuevas licencias de features adoptadas (D/F) deben añadirse.
- **Esfuerzo:** 0 (preservar) · **Prioridad:** P0 · **Recomendación:** `KEEP OURS`.

### H-09 — Remote Access / Phone Remote / relay / telemetría y features de vendor
- **Subsistema:** H — SEGURIDAD/PORTABILIDAD · servicios remotos.
- **Descripción:** Upstream v2.2.12 incluye fixes y mejoras de Remote Access/Phone Remote/relay (p. ej. `52d3a37354` absorción de errores WebSocket pre-open y múltiples fixes UI de phone-remote) y servicios de relay/telemetría; CHATSY no incorpora Official Relay/Phone Remote oficial ni telemetría Cherry (MISSION_026 §3; `check-chatsy-artifacts` prohíbe dominios/URLs CherryHQ; `ProviderRegistryUpdaterService` off).
- **Estado upstream:** Presente; `@cherrystudio/relay-client`/`relay-protocol` siguen anche en dependencias base CHATSY (código heredado), pero la activación/uso oficial no forma parte de la distribución CHATSY.
- **Estado CHATSY:** Código base de remoteAccess/relay permanece en el árbol (dependencias `@cherrystudio/relay-client`/`relay-protocol` en package.json según chequeo), pero la política/documentación MISSION_026 excluye Official Relay/Phone Remote/telemetría y `chatsy:artifacts:check` bloquea dominios Cherry; no se declara soporte oficial ni se validó en esta auditoría.
- **Archivos/commits:** upstream `52d3a37354`, commits `phone-remote` (`febf12915d`, `c85fdc06b6`, `79b8b57aa7`, `203c89a590`, `81c421ab72`, `84b3294811`, `2c5ebff651`, `5f381d061d`, `038dd52987`, etc.), telemetría `@cherrystudio/analytics-client`; CHATSY `docs/chatsy/MISSION_026_V040_RELEASE_REPORT.md` §3, `scripts/chatsy/check-chatsy-artifacts.mjs`, `package.json` (`relay-client`/`relay-protocol` heredados), `src/main/services/remoteAccess/*`.
- **Evidencia:** `evidence/upstream-commit-catalog.tsv` (phone-remote/remote-access/cloud); `docs/chatsy/MISSION_026_V040_RELEASE_REPORT.md`; `scripts/chatsy/check-chatsy-artifacts.mjs` `FORBIDDEN_TOKENS` (dominios Cherry/cloud, no relay explícito); `evidence/package-diff` (analytics/relay presentes en ambos).
- **Beneficio:** No adoptar evita reabrir superficie remota/telemetría y dependencias de relay; mantiene foco local/portable y provider-agnostic.
- **Dependencias:** Si en el futuro COMMAND aprueba remote access local propio, revisar `52d3a37354` aisladamente; no importar Phone Remote/relay ni analytics v2; no requiere cambios ahora.
- **Riesgo:** Bajo si se excluye; riesgo de reactivación accidental si se actualizan dependencias/onboarding/cloud por arrastre; mantener `ProviderRegistryUpdaterService`/apps remotos apagados.
- **Portabilidad:** Sin red/servicios externos obligatorios; menos dependencias activas; mantener sin puertos/registro; el código heredado debe seguir sin activarse por defecto.
- **Compatibilidad TASTE/Vault:** Sin impacto; no usar relay/telemetría para TASTE/Vault; TASTE sync cloud sigue desactivada.
- **Licencia:** Relay/analytics propietarios/terceros; no promover su uso.
- **Esfuerzo:** 0 (excluido) · **Prioridad:** P0 · **Recomendación:** `REJECT` (salvo autorización futura específica para remote access propio).

### H-10 — Licencias/avisos de nuevos runtimes y paquetes (llama.cpp, MLX, Ryzen bridge, paquetes runtime)
- **Subsistema:** H — SEGURIDAD/PORTABILIDAD · licencias.
- **Descripción:** Las features diferidas introducen componentes de terceros: llama.cpp/llama-server (MIT según proyecto upstream), bindings `@mlx-node/*` (npm), Ryzen Hybrid Bridge de terceros (`lianshuang-photo/ryzen-hybrid-bridge`, licencia no verificada), paquetes runtime MIT con LICENSE propio (`#29635`), y nuevos binarios descargados (FFmpeg/mmproj, CUDA/Vulkan). `chatsy:artifacts:check` exige avisos/licencias y el ZIP conserva `LICENSE`, `THIRD_PARTY_NOTICES.md`, licenses Electron/Chromium/deps.
- **Estado upstream:** Upstream añade LICENSE a 34 paquetes runtime (47 LICENSE en `packages/` vs 11 en CHATSY), pero no audita aquí todas las licencias de runtimes descargados; el bridge Ryzen es repo de terceros.
- **Estado CHATSY:** `LICENSE` AGPL-3.0-or-later, `THIRD_PARTY_NOTICES.md`, checker de artefactos (432 licencias/avisos en v0.4.0, 14 tokens prohibidos); `packages/` con 11 LICENSE; no incluye aún runtimes gestionados nuevos.
- **Archivos/commits:** upstream `48403a5569` (LICENSE MIT en packages), `e9506bde77`/`8d3ced8d9d` (runtime catalog/models), `d056de3eca` (llama-server/retira node-llama-cpp), `docs/dev/references/ai/local-models.md` (ryzen bridge); CHATSY `LICENSE`, `THIRD_PARTY_NOTICES.md`, `scripts/chatsy/check-chatsy-artifacts.mjs`.
- **Evidencia:** conteo LICENSE 11 vs 47; `evidence/package-diff-up-vs-chatsy.txt`; `evidence/local-ai-summary.txt`; `scripts/chatsy/check-chatsy-artifacts.mjs`; `upstream-reference/docs/dev/references/ai/local-models.md` (Ryzen releases de terceros).
- **Beneficio:** Cumplimiento legal y trazabilidad antes de distribuir binarios/modelos; evita bloqueos de artefactos/avisos.
- **Dependencias:** Solo si se adoptan D-02/D-04/E-03/F-01/F-05/H-06; requiere revisión legal/SPDX de cada runtime y actualizar `THIRD_PARTY_NOTICES`/checker; no es bloqueante para P0–P3 actuales (que no añaden binarios).
- **Riesgo:** Medio-legal: licencias de bridge Ryzen/MLX/binarios no verificadas en esta auditoría; distribuir sin avisos podría incumplir; empaquetar binarios grandes/plataformas aumenta tamaño y falsos positivos; descargas on-demand requieren aceptación/verificación.
- **Portabilidad:** Avisos/licencias dentro del ZIP portable; descargas de terceros fuera de línea deben verificar hash/firma y almacenarse en `chatsy-data`; no incluir componentes no redistribuibles.
- **Compatibilidad TASTE/Vault:** Sin impacto funcional; no incluir claves/notices con datos personales.
- **Licencia:** llama.cpp MIT; `@mlx-node/*`/Ryzen bridge a verificar; paquetes runtime MIT; mantener AGPL app y avisos de terceros.
- **Esfuerzo:** S (revisión) + actualización de avisos al adoptar features · **Prioridad:** P3/P4 (prerrequisito de D/E/F de runtime) · **Recomendación:** `INVESTIGATE`.

---

## Matriz resumida de decisiones

| ID | Hallazgo | Recomendación | Prioridad | Esfuerzo |
|---|---|---|---|---|
| A-01 | Avatares: Upload/color/defaults/stop animación | ADAPT | P2 | S–M |
| A-02 | Minimal Mode experimental | DEFER | P4 | XL |
| A-03 | Cabecera de mensaje ocultable + identidad top bar | ADAPT | P2 | M |
| A-04 | Grupos de proceso vivos: folding/compactación | ADAPT | P2 | L |
| A-05 | Tool timeline evidencia + web fetch chips | ADAPT | P3 | L (XS chips) |
| A-06 | Commentary/fases de agente | ADAPT | P3 | M |
| A-07 | StreamText/scroll rendering perf | ADAPT | P2/P3 | M |
| A-08 | Notificaciones centro vs OS | ADAPT | P2 | M |
| A-09 | Pulido UI/accesibilidad/responsive | ADAPT | P2 | M |
| B-01 | Compatibilidad proveedores U03-01..05 | ALREADY PRESENT | P0 | 0 |
| B-02 | Tren parches SDK/transporte | DEFER | P4 | L–XL |
| B-03 | Catálogo de modelos/proveedores | ADAPT | P2 | S–M |
| B-04 | Preset Qwen Token Plan | DEFER | P4 | M |
| B-05 | CherryIN/Cherry Cloud/comercial | REJECT | P0 | 0 |
| B-06 | Escape API keys Web Search | ADOPT | P1 | XS |
| B-07 | Búsqueda: snippets/autolink/perf | ADOPT | P2 | S |
| B-08 | Fixes esquema/MCP/cron/billing | ADAPT | P2 | S–M |
| B-09 | UX selección modelo/proveedor | ADAPT | P3 | M |
| B-10 | Orden mensajes sesión + índice pos (#29978) | ADAPT | P2 | M–L |
| C-01 | TASTE Engine y CS-TASTE-002-A1 | KEEP OURS | P0 | 0 |
| C-02 | Coexistencia memoria upstream/prompts | KEEP OURS | P3* | S–M |
| C-03 | Frontera sync/cloud/portable TASTE | KEEP OURS | P0 | 0 |
| C-04 | TASTE + usage/export | ADAPT | P3 | XS–S |
| D-01 | Watchdog de descarga U04-01 | ALREADY PRESENT | P0 | 0 |
| D-02 | Pila gestionada GGUF/MLX/Ryzen + UI | DEFER | P4 | XL |
| D-03 | Planner hardware/memoria/cuantización | DEFER | P4 | M |
| D-04 | Dependencias/rutas/runtime LOCAL AI gestionada | DEFER | P4 | L |
| D-05 | Proveedores locales externos/CHATSY HOME | KEEP OURS | P0 | 0 |
| E-01 | P01–P05 + CS-WORK + CS-FIX + TASTE integrados | ALREADY PRESENT | P0 | 0 |
| E-02 | Bash en segundo plano / shell completion | ADAPT | P3 | L |
| E-03 | Pi RPC nativo + Claude sin binarios plataforma | DEFER | P4 | L |
| E-04 | Runtime open contract + resource leases/sharing | DEFER | P4 | XL |
| E-05 | Usage unificado + export | ADAPT | P3 | M–L |
| E-06 | Upgrades in-place de CLIs | DEFER | P4 | M |
| E-07 | Worktree defaults + plugin VCS | ADAPT | P3 | L |
| E-08 | Delivery entre sesiones/notificaciones/tareas | ADAPT | P3 | M–L |
| E-09 | Aprobaciones/política tools/composer | ADAPT | P2 | M–L |
| E-10 | UI sesiones/proyectos/workspace | ADAPT | P3 | M |
| F-01 | Plataforma agent-plugins + catálogo tools | DEFER | P4 | XL |
| F-02 | Tarballs npm firmados/catálogo | DEFER | P4 | L |
| F-03 | UX/validación Extensiones/Skills | ADAPT | P2/P3 | M |
| F-04 | Consentimiento remoto/marca/base CHATSY SKILLS | KEEP OURS | P0 | 0 |
| F-05 | LICENSE/metadatos paquetes runtime | ADAPT | P3 | S |
| G-01 | Núcleo de artefactos/reportes/HTML | ALREADY PRESENT | P0 | 0 |
| G-02 | Centrado imagen file-preview | ADOPT | P2 | XS |
| G-03 | Documentos/Office + guard PDF (keep tool name) | ALREADY PRESENT / KEEP OURS | P0 | 0 |
| G-04 | Fallback rehype-harden-markdown | ADOPT | P2 | XS |
| G-05 | Artefactos/GenUI/tools bajo plugins | DEFER | P4 | L |
| H-01 | Credential Vault CHATSY | KEEP OURS | P0 | 0 |
| H-02 | Fixes seguridad/portabilidad ya adaptados | ALREADY PRESENT | P0 | 0 |
| H-03 | Residual path guard + lote hardening seguridad | ADAPT/ADOPT | P1/P2 | S–M |
| H-04 | Migraciones 0065/0066 / secuenciación | ADAPT | P2 | M |
| H-05 | Dependencias/servicios propietarios | REJECT | P0 | 0 |
| H-06 | Tren deps/parches/toolchain | DEFER | P4 | XL |
| H-07 | Rutas/preboot ALWAYS PORTABLE | ADAPT | P3/P4 | M |
| H-08 | Empaquetado/updater/marca/avisos | KEEP OURS | P0 | 0 |
| H-09 | Remote Access/Phone Remote/relay/telemetría | REJECT | P0 | 0 |
| H-10 | Licencias/avisos nuevos runtimes | INVESTIGATE | P3/P4 | S |

\* C-02: `KEEP OURS` como recomendación primaria; si se adopta F-01, requiere `ADAPT` obligatorio (no sustituye la recomendación de auditoría del componente propio).
