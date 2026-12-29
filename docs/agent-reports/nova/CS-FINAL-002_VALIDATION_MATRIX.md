# CS-FINAL-002 — Matriz de validación

**Baseline:** `076c91e31839f299a8790372c5164025de32cd5d`
**Rama:** `fix/cs-final-002-functional-closure`
**Worktree:** `C:\Azuara\Chatsy Studio-FINAL-002`
**Commit funcional:** `028481282df7d4e824d3ef7e37741678c203eead`
**Versión:** 0.4.1 (sin cambio)

## 1. Matriz por hallazgo

| ID | Clasificación | Archivos modificados | Corrección / decisión | Pruebas ejecutadas | Resultado | Evidencia | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CS-OWNER-013 | Defecto reproducible / política autorizada | `shared/data/types/taste.ts`, `tasteMemoryEngine.ts`, `tasteMemoryFingerprint.ts`, `tasteMemoryIntent.ts`, `tasteMemoryOperations.ts`, `tasteStore.ts`, `tasteService.ts`, `tasteMemoryFinal001.test.ts` | Tombstones `content` / `category` / `legacy`; borrado permanente solo bloquea contenido/variantes y permita nueva categoría; bloqueo explícito de categoría; protección `legacy`; importación no resucita | Casos deterministas en `tasteMemoryFinal001.test.ts` + TASTE completo | 169/169 TASTE PASS | `logs/taste-suite-final.log` | Corregido y verificado |
| CS-OWNER-015 | Comportamiento correcto / diferencia de metadatos | Nueva prueba `packages/provider-registry/src/__tests__/cs-final-002-provider-capabilities.test.ts`; sin cambio funcional | OpenRouter aporta `serverTools`; OpenDesign no; capacidades base del catálogo preservadas; overrides manuales persisten | Provider registry completo + prueba nueva | 687/687 PASS (43 archivos) | `logs/provider-registry.log`, `evidence/provider-capabilities.json` | Revisado y documentado |
| CS-OWNER-001 | Funcionalidad existente que requería ajuste | `shared/data/types/assistant.ts`, `PaintingTool.ts`, `buildAgentParams.ts`, `generateImageTool.tsx`, pruebas | `generate_image` disponible por defecto si hay modelo de Pinturas; opt-out explícito; compatibilidad legados; señal efectiva en params | `PaintingToolOutputs` + `attachmentRouting` 38/38; gating UI 6/6; Tool Gating 367/367 | PASS | `logs/pdf-and-painting.log`, `logs/renderer-image-taste.log`, `logs/tool-gating-final.log` | Corregido y verificado (simulado) |
| CS-OWNER-002 | Limitación arquitectónica | Ninguno (investigación) | PDF nativo inline para modelos compatibles; ruta no nativa extrae texto/OCR global; sin rasterizado selectivo a visión | `attachmentRouting.test.ts` dentro del lote PDF 38/38 | PASS de regresión; funcionalidad no expandida | `logs/pdf-and-painting.log`; `src/main/ai/messages/attachmentRouting.ts` | Documentado; limitación |
| CS-OWNER-003 | Funcionalidad existente incompleta | `ConversationNotificationService.ts`, `NotificationService.test.ts` | Suscripción a `AgentSessionRuntimeService.onTurnTerminal`; éxito/error con `NotificationService` y dedupe; pausa/row-roll sin notificar; sin contenido privado | 2 pruebas WORK focalizadas + tipos/build | 2/2 PASS | `logs/work-notifications-final.log`, `logs/typecheck.log` | Corregido y verificado en pruebas; pendiente confirmación OS real |
| CS-OWNER-004 | Defecto reproducible en PDF de Notas + limitación de artefactos de modelo | `PrintService.ts`, `PrintService.test.ts` | A4 100% (elimina 176mm > 174mm), paginación de tablas/`thead`, `break-inside`, ajuste de palabras; referencia aritmética validada; sin motor de documentos nuevo | `PrintService.test.ts` + main focalizado + cálculo de referencia | 32 PASS PrintService; 170 PASS main focalizado | `logs/main-focused.log`, `evidence/artifact-reference-calculations.json` | Parcial: CSS PDF corregido; artefactos de modelo documentados |
| CS-OWNER-006 | Inventario documental | Ninguno | Inventario de 24 directorios de skills empaquetadas + guía interna; sin repositorio ni instalación nueva | Pruebas de skills del lote main focalizado | 105 PASS / 3 EPERM symlink ambientales | `evidence/skills-inventory.json`, `logs/main-focused.log` | Documentado |
| Limpieza de sesiones y avisos | Avisos duplicados / estado existente | `TerminalResourcesProvider.tsx`, `AgentWorkbenchResourceTabs.test.tsx` | Un solo canal de error por operación; retry no disponible explicado; descarte seguro mediante pestaña de limpieza | `AgentWorkbenchResourceTabs.test.tsx` + renderer focalizado | 54 PASS; 100 PASS renderer | `logs/renderer-workbench-tabs.log`, `logs/renderer-closure-final.log` | Corregido y verificado |
| Accesibilidad y menores | Revisión focalizada | `packages/provider-registry/data/providers.json` (fila `cherryin` faltante + hash) | `catalog-source-sync` corregido; TASTE/privacidad revalidados; `aria-hidden` del toast Vault documentado sin cambio riesgoso | Provider registry + UI accesibilidad | 687/687 provider; 42/42 UI | `logs/provider-registry.log`, `logs/ui-accessibility.log` | Parcial: catalog corregido; aria-hidden documentado |

## 2. Pruebas deterministas obligatorias CS-OWNER-013

Ejecutadas en `src/main/features/taste/__tests__/tasteMemoryFinal001.test.ts` (suite TASTE 169/169):

1. Eliminación permanente de residencia (Saltillo y revisión histórica) elimina cadenas de revisiones y conserva cifrado.
2. Mención casual posterior de Saltillo y variante normalizada (`i live in saltillo!!!`) no genera candidata.
3. Nueva residencia en Guadalajara sí genera candidata `proposed` sin activarse automáticamente; su confirmación crea memoria activa.
4. Otra categoría (empleador) sigue generando candidata.
5. Importación de respaldo antiguo con Saltillo/revisión eliminada no restaura ni activa datos.
6. Exportación/importación conservan `scopeKind` y compatibilidad con sobres antiguos.
7. Reinicio de servicio (`TasteService.open` sobre el mismo store) conserva tombstones de contenido.
8. Solicitud explícita de recordar Saltillo está autorizada y renueva ese contenido; no borra tombstones de otros contenidos eliminados.
9. Bloqueo explícito “Nunca recuerdes mi residencia” purga la categoría activa y crea tombstone `category`; candidatas/importaciones de residencia quedan bloqueadas; otras categorías continúan permitidas.
10. Tombstones `legacy` sin `scopeKind` siguen bloqueando por slot en candidatas y por fingerprint/slot en importación (prueba de helpers `tombstoneBlocksCandidate` / `tombstoneBlocksImportedMemory`).
11. Autorizaciones exactas, idempotencia y rechazo de mutaciones no autorizadas siguen pasando en las pruebas A1 existentes dentro de TASTE 169/169.

## 3. Pruebas de hallazgos con proveedor simulado

- **CS-OWNER-001:** `PaintingTool.test.ts` valida no modelo / opt-out explícito / legados sin marca / opt-in; `generateImageTool.test.tsx` valida UI y persistencia del toggle; `PaintingToolOutputs.integration.test.ts` valida salida de errores y generación con stubs sin llamadas comerciales; `buildAgentParams` dentro de Tool Gating valida señal efectiva. No se generaron imágenes reales de pago.
- **CS-OWNER-003:** `NotificationService.test.ts` con mocks verifica creación de notificación nativa de finalización WORK, foco en conversación agente, deduplicación de replay, notificación de error y silencio en `paused`/`row-roll`.
- **CS-OWNER-004:** `PrintService.test.ts` valida HTML imprimible sin `176mm`, con `max-width: 100%`, `overflow-wrap: anywhere`, `thead` de grupo de tabla, `break-inside` de filas/pre y unidades; cálculo de referencia verificado en `artifact-reference-calculations.json`.
- **CS-OWNER-015:** `cs-final-002-provider-capabilities.test.ts` verifica la separación OpenDesign/OpenRouter y la procedencia de capacidades; prueba existente `ProviderRegistryService.providerLocal` verifica persistencia de override manual de capacidades.

## 4. Resultados de ejecución

| Comando / suite | Resultado | Log |
| --- | --- | --- |
| TASTE (24 archivos) | 169/169 PASS, exit 0 | `.context/verification/cs-final-002/logs/taste-suite-final.log` |
| Tool Gating (2 archivos) | 367/367 PASS, exit 0 | `logs/tool-gating-final.log` |
| Renderer focalizado (5 archivos) | 100/100 PASS, exit 0 | `logs/renderer-closure-final.log` |
| Notificaciones WORK (`-t WORK`) | 2/2 PASS, exit 0 | `logs/work-notifications-final.log` |
| Provider registry (43 archivos) | 687/687 PASS, exit 0 | `logs/provider-registry.log` |
| PDF/attachment + Pintura | 38/38 PASS, exit 0 | `logs/pdf-and-painting.log` |
| Main focalizado (incluye Image/Print/Skills/ProviderLocal) | 170 PASS; 3 fallos EPERM symlink en `SkillService` (entorno Windows) | `logs/main-focused.log` |
| TypeScript | PASS | `logs/typecheck.log` |
| i18n | PASS | `logs/i18n-check.log` |
| Oxfmt/Oxlint (hook pre-commit) | PASS | commit funcional `028481282d` |
| `corepack pnpm build` | PASS, exit 0 | `logs/build.log`, `logs/build-exit.txt` |
| `git diff --check` | PASS, exit 0 | `logs/diff-check.log` |

No se generó ZIP ni release. No se ejecutaron pruebas comerciales ni se accedió a perfiles del propietario.

## 5. Limitaciones de cobertura (detalle en `CS-FINAL-002_KNOWN_LIMITATIONS.md`)

- **CS-OWNER-003:** notificaciones WORK verificadas con mocks; no observación visual directa del sistema operativo en escritorio real; la suite completa `NotificationService.test.ts` no queda verde localmente por fallos del bloque de anuncios oficiales bajo el mock de Electron (no relacionados con WORK; los 2 casos WORK pasan).
- **CS-OWNER-001:** sin proveedor de imágenes real ni créditos; comportamiento de selección del modelo depende del modelo simulado en pruebas.
- **CS-OWNER-002:** sin rasterizado selectivo de páginas PDF a visión; ruta nativa de proveedor conservada.
- **CS-OWNER-004:** sin motor propio ni validación universal de formatos generados por modelos.
- **CS-OWNER-013:** normalización determinista no reconoce paráfrasis semánticas; bloqueo explícito cubre categorías fijas mapeadas.
- **Accesibilidad:** toast Vault sigue `aria-hidden` bajo diálogo modal Radix (visible visualmente); no se cambió el foco modal.
- **Entorno:** 3 pruebas `SkillService` fallan por EPERM de symlinks en Windows; el paquete `.context/` de evidencias está fuera de Git y deberá archivarse en CS-FINAL-003.
