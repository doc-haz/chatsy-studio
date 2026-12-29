# CS-FINAL-002 — Reporte de cierre funcional

**Agente:** NOVA
**Producto:** CHATSY STUDIO 0.4.1
**Baseline:** `076c91e31839f299a8790372c5164025de32cd5d` (`chatsy-integration`)
**Rama:** `fix/cs-final-002-functional-closure`
**Worktree:** `C:\Azuara\Chatsy Studio-FINAL-002`
**Commit funcional:** `028481282df7d4e824d3ef7e37741678c203eead`
**Dictamen:** **LISTO PARA EMPAQUETADO DEFINITIVO CS-FINAL-003 (con limitaciones documentadas)**

No se generó ZIP, no se cambió la versión 0.4.1, no se tocó el portable diario, no hubo push, merge, release ni acceso a perfiles/credenciales del propietario. Las pruebas con proveedores reales siguen siendo responsabilidad del OWNER.

## 1. Estado por hallazgo

| Hallazgo | Clasificación | Estado final |
| --- | --- | --- |
| CS-OWNER-013 — política de tombstones | Defecto reproducible / cambio de política autorizado | **Corregido y verificado** |
| CS-OWNER-015 — capacidades de proveedores | Comportamiento correcto / diferencia de metadatos | **Revisado y documentado; sin cambio funcional** |
| CS-OWNER-001 — generación natural de imágenes | Funcionalidad existente que requería ajuste | **Corregido y verificado (simulado, sin cargos)** |
| CS-OWNER-002 — comprensión visual de PDF | Limitación arquitectónica | **Documentado; sin nueva funcionalidad** |
| CS-OWNER-003 — notificaciones de WORK | Funcionalidad existente incompleta | **Corregido y verificado en pruebas; pendiente confirmación visual en escritorio real** |
| CS-OWNER-004 — calidad de artefactos | Defecto reproducible en exportación PDF de Notas + limitación de artefactos generados por modelo | **Parcial: CSS PDF corregido; generación Office/PDF de modelos documentada fuera de motor propio** |
| CS-OWNER-006 — inventario de skills | Inventario documental | **Documentado; sin repositorio nuevo** |
| Limpieza de sesiones y avisos | Funcionalidad existente con avisos duplicados | **Corregido y verificado** |
| Accesibilidad y pendientes menores | Revisión focalizada | **Parcial: catalog-source-sync corregido; Vault aria-hidden documentado; TASTE/privacidad ya cubiertos** |

## 2. CS-OWNER-013 — Política de tombstones

- **Evidencia original:** al eliminar permanentemente la residencia en Saltillo, una nueva residencia en Guadalajara no generaba candidata porque el tombstone bloqueaba todo el slot `residence`.
- **Causa:** los tombstones solo se comparaban por `fingerprint` o por `kind + key + scope`, sin distinguir alcance de contenido, bloqueo explícito de categoría ni tombstones históricos de alcance indeterminado.
- **Archivos modificados:** `src/shared/data/types/taste.ts`, `src/main/features/taste/memory/tasteMemoryEngine.ts`, `tasteMemoryFingerprint.ts`, `tasteMemoryIntent.ts`, `tasteMemoryOperations.ts`, `src/main/features/taste/store/tasteStore.ts`, `tasteService.ts`, `src/main/features/taste/__tests__/tasteMemoryFinal001.test.ts`.
- **Corrección:** campo `scopeKind` (`content`, `category`, `legacy`, con ausencia = `legacy` para compatibilidad). Los borrados nuevos generan tombstones `content`; `proposeCandidate` bloquea solo el contenido/variantes normalizadas y permite candidatas de contenido nuevo en la misma categoría; `importPortableEnvelope` bloquea contenido eliminado, categorías bloqueadas y tombstones `legacy` conservadores. Se añadió bloqueo explícito de categoría por lenguaje natural (“nunca recuerdes mi residencia” y equivalentes para residencia, empresa, profesión, cumpleaños y alergia) que purga esa categoría y bloquea futuras candidatas/importaciones. La autorización explícita de recordar/corregir/restaurar renueva la autorización para el valor exacto (elimina tombstone de contenido coincidente; en categoría/legado renueva el slot conforme a la política previa).
- **Pruebas:** casos deterministas de contenido eliminado idéntico, variante normalizada, nueva categoría permitida sin activación automática, otra categoría, importación de respaldo antiguo, persistencia tras reinicio, bloqueo explícito de categoría, tombstones históricos `legacy` y autorización explícita. Suite TASTE: **24 archivos / 169 pruebas PASS**.
- **Resultado:** cumple el comportamiento obligatorio sin almacenar contenido eliminado en claro.
- **Limitaciones:** solo normalización determinista; paráfrasis semánticas no identificables siguen siendo limitación documentada. Las frases de bloqueo de categoría cubren las categorías mapeadas; categorías arbitrarias no se interpretan.
- **Riesgo de regresión:** bajo; pruebas de autorización A1, idempotencia, exportación/importación y cifrado pasan.
- **Estado final:** **Corregido y verificado.**

## 3. CS-OWNER-015 — Capacidades de proveedores

- **Evidencia original:** OpenRouter y OpenDesign muestran indicadores distintos para modelos DeepSeek aparentemente equivalentes.
- **Causa:** diferencia legítima de metadatos. OpenRouter declara `serverTools` (web search/url context) y `reasoningContracts`; OpenDesign no declara `serverTools`. Ambos comparten el modelo base del catálogo (`deepseek-v4-1-flash`), cuyas capacidades de catálogo incluyen `function-call`, `image-recognition`, `reasoning` y `structured-output`, y controles de razonamiento de catálogo (`none/low/high/max`). La ausencia de búsqueda web en OpenDesign no es un error de inferencia: no hay capacidad declarada que copiar. La configuración manual de capacidades ya existe y persiste (prueba `keeps a manual NVIDIA capability override of $capabilities after reload`).
- **Archivos modificados:** solo prueba determinista nueva `packages/provider-registry/src/__tests__/cs-final-002-provider-capabilities.test.ts` y evidencia; **sin cambio de comportamiento**.
- **Pruebas:** suite `provider-registry` **43 archivos / 687 pruebas PASS**, incluyendo la prueba nueva de separación OpenRouter/OpenDesign y la prueba existente de persistencia manual; `ProviderRegistryService.providerLocal` PASS.
- **Resultado:** no se copiaron capacidades indiscriminadamente ni se inventaron; se distinguish capacidades de catálogo, declaradas por proveedor y sobrescritura manual.
- **Limitaciones:** proveedores externos pueden no exponer metadatos completos; no se consumieron créditos ni se consultó OpenDesign en vivo.
- **Riesgo de regresión:** nulo (no hubo cambio funcional).
- **Estado final:** **Revisado y documentado; comportamiento correcto.**

## 4. CS-OWNER-001 — Generación natural de imágenes

- **Evidencia original:** una petición natural en CHAT podía devolver solo texto porque `generate_image` no se ofrecía sin activar antes un modo/booleano por asistente.
- **Causa:** `PaintingTool.applies` exigía `assistant.settings.enableGenerateImage === true`, cuyo valor por defecto era `false` incluso con modelo de Pinturas configurado; los asistentes persistidos con el antiguo `false` quedaban bloqueados.
- **Archivos modificados:** `src/shared/data/types/assistant.ts`, `src/main/ai/tools/adapters/aiSdk/builtin/PaintingTool.ts`, `src/main/ai/runtime/aiSdk/params/buildAgentParams.ts`, `src/renderer/components/composer/tools/definitions/generateImageTool.tsx`, pruebas `PaintingTool.test.ts` y `generateImageTool.test.tsx`.
- **Corrección:** `isGenerateImageEnabledForAssistant` habilita por defecto el tool natural cuando hay modelo de Pinturas configurado; el toggle del compositor es un opt-out explícito que guarda `generateImagePreferenceExplicit: true`; los asistentes legados sin esa marca siguen habilitados aunque tuvieran `enableGenerateImage: false`. `buildAgentParams` propaga la señal efectiva solo cuando existe modelo de imágenes configurado. Se reutilizan la herramienta, el servidor de Pinturas, el renderizado de adjuntos y los errores existentes; no se creó motor de generación independiente.
- **Pruebas:** `PaintingTool.test.ts` y `generateImageTool.test.tsx` (6 PASS), `PaintToolOutputs.integration.test` y `attachmentRouting.test.ts` (38 PASS), Tool Gating 367 PASS.
- **Resultado:** la generación natural queda disponible sin cambiar de modelo conversacional ni abrir Pinturas; errores reales siguen devolviendo nota de error del tool y no se afirma imagen cuando no la hay.
- **Limitaciones:** no se llamó a ningún proveedor real de generación (sin créditos); la decisión del modelo de invocar la herramienta se validó con pruebas simuladas/mocks; si no hay modelo de Pinturas configurado, el tool no se ofrece.
- **Riesgo de regresión:** medio-bajo; cubierto por pruebas de gating, UI y salidas; preserva toggle opt-out.
- **Estado final:** **Corregido y verificado con proveedores simulados.**

## 5. CS-OWNER-002 — Comprensión visual de PDF

- **Evidencia original:** la extracción textual funcionaba, pero la página de una figura científica se identificó mal en una prueba previa.
- **Investigación:** `src/main/ai/messages/attachmentRouting.ts` mantiene PDF nativo inline para modelos/proveedores compatibles (`pdf` en `nativeFileSupport`) y para el resto extrae texto; `src/main/ai/services/localDocument/documentToMarkdown/handler.ts` convierte PDF escaneado a Markdown por OCR de todas las páginas, sin mapear páginas físicas a numeración impresa ni renderizado selectivo hacia visión. Prueba existente: `keeps a native PDF inline, extracts text for a non-native one`.
- **Causa:** no existe una ruta de enrutamiento que rasterice páginas específicas de un PDF a imágenes para modelos compatibles con visión; resolverlo requeriría nuevo tool/flujo de selección de páginas y OCR/rasterización (expansión arquitectónica).
- **Archivos modificados:** ninguno (solo documentación/evidencia).
- **Resultado:** se preserva la ruta nativa existente; se documenta que no hay comprensión visual selectiva universal y no se debe afirmar inspección visual cuando solo hubo extracción de texto.
- **Estado final:** **Limitación arquitectónica documentada; sin nueva funcionalidad.**

## 6. CS-OWNER-003 — Notificaciones de CHATSY WORK

- **Evidencia original:** WORK no emitía notificaciones perceptibles de finalización/error; las aprobaciones ya usaban el servicio existente.
- **Causa:** `ConversationNotificationService` se suscribía a eventos de chat y aprobaciones, pero no a `AgentSessionRuntimeService.onTurnTerminal`; por ello los cierres exitosos/erróneos de sesiones WORK no generaban notificación.
- **Archivos modificados:** `src/main/services/ConversationNotificationService.ts`, prueba `src/main/services/__tests__/NotificationService.test.ts`.
- **Corrección:** se suscribe a `onTurnTerminal` (solo `boundary === 'turn'`): éxito → notificación `task-completion` reutilizando `NotificationService.publish` con `completion: true` (respeta preferencias de centro/OS y sonido de finalización); error → `publishTaskResult` con `status: 'failed'`; `paused`/`row-roll` no notifican. Se usa solo el nombre de la conversación (sin contenido privado) y claves de deduplicación (`task-completion:${topicId}:${assistantMessageId}` / `agent-turn:${assistantMessageId}`). Aprobaciones siguen reutilizando `deliverConversationNotification`.
- **Pruebas:** 2 pruebas nuevas en `NotificationService.test.ts` (`WORK task completion...`, `WORK errors...`) PASS con mocks de servicios; suite completa de notificaciones focalizada mediante `-t WORK`: 2/2 PASS.
- **Resultado:** finalizaciones y errores de WORK generan notificación perceptible mediante la infraestructura existente, sin sonidos repetitivos ni contenido privado en el cuerpo.
- **Limitaciones:** no se verificó visualmente una notificación nativa real en una sesión de escritorio interactiva en esta estación; la suite completa `NotificationService.test.ts` mantiene fallos del bloque de anuncios oficiales bajo el mock de Electron local (no relacionados con WORK). El sonido depende de las preferencias existentes (`completion_sound`) y SO.
- **Riesgo de regresión:** bajo; eventos terminales deduplicados y pruebas dirigidas pasan.
- **Estado final:** **Corregido y verificado en pruebas; pendiente confirmación visual OS en escritorio real.**

## 7. CS-OWNER-004 — Calidad de artefactos

- **Evidencia original:** desbordamiento PDF, inconsistencia anual/mensual y validación visual incompleta en artefactos generados.
- **Investigación:** CHATSY no tiene un motor propio de generación de documentos Office/PDF; los archivos son producidos por modelos/agentes con toolchain (Python/uv) y `office-transform` solo extrae/edita/valida estructuras existentes. La exportación PDF propia de Notas usa `PrintService.buildPrintableHtml`.
- **Causa reproducible en código propio:** `PrintService` usaba `main { max-width: 176mm }` dentro de A4 con márgenes de 18mm (ancho imprimible 174mm), produciendo desborde de 2mm; tablas con `break-inside: avoid` y celdas sin `overflow-wrap`/`word-break` podían desbordar o no paginar; `pre` bloqueaba saltos.
- **Archivos modificados:** `src/main/services/PrintService.ts`, prueba `PrintService.test.ts`.
- **Corrección:** `main` a `width: 100%; max-width: 100%`; título con `overflow-wrap: anywhere`; `pre` con `break-inside: auto`; tablas con `break-inside: auto`, `thead { display: table-header-group }`, filas `break-inside: avoid`; celdas con `overflow-wrap: anywhere; word-break: break-word`; enlaces e imágenes con ajuste.
- **Valores de referencia verificados:** 85 W × 24 h = 2.04 kWh/día y 8.16 MXN/día a 4 MXN/kWh; 30 días = 61.2 kWh y 244.80 MXN; 365 días = 744.6 kWh y 2,978.40 MXN; doce meses de 30 días (360 días) darían 734.4 kWh y 2,937.60 MXN, por lo que debe distinguirse el año de 365 días. Evidencia: `.context/verification/cs-final-002/evidence/artifact-reference-calculations.json`.
- **Pruebas:** `PrintService.test.ts` (32 PASS incluyendo la nueva prueba de ancho A4/paginación/ajuste) y main-focused 170 PASS.
- **Resultado:** desbordamiento/paginación del PDF propio de Notas corregido y probado; no se atribuyen errores de cálculo/maquetación de archivos Office/PDF generados por modelos al motor de la aplicación.
- **Limitaciones:** no se reconstruyó un motor de documentos; no hay validación universal de PDF/DOCX/XLSX/PPTX generados por modelos; la coherencia anual/mensual de esos archivos depende del modelo/herramienta que los crea y debe validarse en el flujo de artefactos. La validación visual de formatos generados por modelo no se amplió.
- **Riesgo de regresión:** bajo; solo CSS de impresión y prueba nueva.
- **Estado final:** **Parcial: defecto propio de PDF de Notas corregido; limitación de artefactos generados por modelo documentada.**

## 8. CS-OWNER-006 — Inventario de skills

Ver `CS-FINAL-002_SKILLS_INVENTORY.md`. No se creó repositorio nuevo, no se instalaron skills externas y no se modificó el registro de skills. Inventario generado en `.context/verification/cs-final-002/evidence/skills-inventory.json`. Suite focalizada de skills: 108 pruebas, 105 PASS y 3 fallos ambientales de symlink EPERM en Windows (`SkillService.test.ts`). Estado: **Documentado**.

## 9. Limpieza de sesiones y avisos

- **Evidencia original:** “Limpieza sin confirmar”, “Reintentar cierre” aparentemente inoperante y avisos duplicados.
- **Investigación:** el ciclo de vida ya conserva `AgentWorkspaceStorageService` y oculta el botón de reintento cuando la operación viva no existe, mostrando explicación (pruebas existentes `keeps unconfirmed cleanup discoverable...` y `shows a single cleanup notice...`). La limpieza no confirma automáticamente registros sin operación viva por seguridad; el aviso puede descartarse cerrando su pestaña de limpieza (`closeCleanup`).
- **Causa reproducible de duplicados:** `TerminalResourcesProvider` publicaba simultáneamente toast e inline (`setError`/`setCloseError` + `toast.error`) para el mismo error de crear/cerrar/promover terminal.
- **Archivos modificados:** `src/renderer/components/terminal/TerminalResourcesProvider.tsx`, prueba `AgentWorkbenchResourceTabs.test.tsx`.
- **Corrección:** un solo canal por tipo de error: creación rechazada → toast (sin error inline duplicado); promoción/cierre → error inline persistente sin toast duplicado; `admission_unavailable` conserva toast único. No se creó administrador de procesos ni se termina nada ajeno.
- **Pruebas:** `AgentWorkbenchResourceTabs.test.tsx` 54 PASS; renderer closure 100 PASS.
- **Resultado:** sin duplicación de avisos; retry no disponible se explica con claridad y el aviso de limpieza es descartable mediante la pestaña existente sin ocultar bloqueos de seguridad.
- **Limitaciones:** un registro con propietario `preparation` sin operación viva no puede confirmarse desde la UI; permanece protegido por seguridad hasta que el propietario/operación confirme.
- **Riesgo de regresión:** bajo.
- **Estado final:** **Corregido y verificado.**

## 10. Accesibilidad y pendientes menores

- **TASTE — detalles técnicos y casilla de privacidad:** ya implementados en CS-FINAL-001 (etiquetas amigables, `<details>` de clave técnica, aviso opcional de privacidad); revalidados en `OnboardingPage.test.tsx`, `TastePreferencesPanel.test.tsx`, `CredentialVaultPanel.test.tsx` (42 PASS).
- **Vault `aria-hidden`:** revisado; el `ToastViewport` se muestra visualmente por encima del diálogo modal, pero Radix marca el subárbol como `aria-hidden` mientras el diálogo está abierto. Mover el portal/alterar el diálogo modal no es un cambio pequeño y seguro; se documenta como limitación de accesibilidad, sin cambio.
- **`catalog-source-sync`:** los 2 fallos preexistentes se debían a que faltaba `cherryin` en `packages/provider-registry/data/providers.json` (el desfase de índices hacía ver `radeon-cloud` reemplazado por `amd-tokenlab`). Se agregó la fila derivada de la fuente y se recalculó el hash de versión; `provider-registry` **687/687 PASS** y `catalog-source-sync` 13/13. Cambio pequeño y seguro.
- **Estado final:** **Parcial: catalog-source-sync corregido; Vault aria-hidden documentado; resto revalidado.**

## 11. Pruebas globales

| Validación | Resultado | Evidencia |
| --- | --- | --- |
| TASTE completo | 169/169 PASS (24 archivos) | `.context/verification/cs-final-002/logs/taste-suite-final.log` |
| Tool Gating | 367/367 PASS (2 archivos) | `logs/tool-gating-final.log` |
| Renderer focalizado (imagen, WORK tabs, Onboarding, TASTE panel, Vault panel) | 100/100 PASS (5 archivos) | `logs/renderer-closure-final.log` |
| Notificaciones WORK | 2/2 PASS | `logs/work-notifications-final.log` |
| Provider registry | 687/687 PASS (43 archivos) | `logs/provider-registry.log` |
| PDF/attachment + pintura | 38/38 PASS | `logs/pdf-and-painting.log` |
| Main focalizado | 170 PASS; 3 fallos ambientales EPERM symlink en `SkillService` | `logs/main-focused.log` |
| TypeScript | PASS | `logs/typecheck.log` |
| i18n | PASS (es-MX/es-ES 8141 renderer / 436 main) | `logs/i18n-check.log` |
| Formato/lint pre-commit | PASS (`oxfmt`, `oxlint`) | commit funcional |
| Compilación oficial | PASS, exit 0 | `logs/build.log`, `logs/build-exit.txt` |
| `git diff --check` | PASS (exit 0) | `logs/diff-check.log` |

## 12. Referencias protegidas y preparación para CS-FINAL-003

- Integración `C:\Azuara\Chatsy Studio-INTEGRATION` permanece en `076c91e31839f299a8790372c5164025de32cd5d`; rama de trabajo `fix/cs-final-002-functional-closure` parte exactamente de ella.
- No se modificaron CLOUD/HOME, portable diario, otros worktrees, perfiles del propietario ni versión `0.4.1`.
- No se generó ZIP portable ni release durante esta misión (indicación expresa).
- La evidencia `.context/verification/cs-final-002/` está fuera del control de versiones (ignorada por Git) y **debe archivarse junto con el repositorio en CS-FINAL-003**. Los informes de `docs/agent-reports/nova/` sí se versionan en el commit documental posterior.
- **Siguiente acción recomendada:** revisar este cierre, archivar evidencia, ejecutar CS-FINAL-003 para empaquetado definitivo y validación final; decidir si se aceptan como limitaciones las rutas PDF visual y notificaciones WORK en escritorio real.

**NOVA queda a la espera de instrucciones de CHATSY COMMAND.**
