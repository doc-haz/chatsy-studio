# CS-FINAL-001 — Corrección consolidada de hallazgos del propietario

**Agente:** NOVA  
**Autoridad:** CHATSY COMMAND / OWNER  
**Producto:** CHATSY STUDIO  
**Idioma:** Español de México (es-MX)  
**Fecha:** 2026-12-28

## 1. Dictamen ejecutivo

**Dictamen: READY FOR COMMAND REVIEW (con limitaciones documentadas).**

Los ocho hallazgos fueron diagnosticados. Se corrigieron y verificaron CS-OWNER-007, CS-OWNER-008, CS-OWNER-009, CS-OWNER-010, CS-OWNER-011, CS-OWNER-012 y CS-OWNER-014. CS-OWNER-013 se diagnosticó como **comportamiento deliberado de privacidad por slot**, se cubrió con pruebas deterministas y **no se modificó su semántica**; queda pendiente de decisión expresa de OWNER/COMMAND si se desea cambiar esa política.

No se declara aceptación definitiva con modelos reales: la validación de CS-OWNER-009 se realizó con proveedor local simulado y pruebas deterministas; la confirmación con OpenRouter/DeepSeek real corresponde al OWNER en un nuevo OWNER LIVE TRIAL. No se consumieron créditos reales ni se usaron credenciales del propietario.

## 2. Baseline, rama y commits

- **Repositorio de integración:** `C:\Azuara\Chatsy Studio-INTEGRATION` (intacto, limpio, HEAD `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`, rama `chatsy-integration`).
- **Worktree de trabajo:** `C:\Azuara\Chatsy Studio-FINAL-001`.
- **Rama:** `fix/cs-final-001-owner-findings`.
- **Base:** `ef8079ed471986c6cfb4b1195ea5539b273ed9cd` (versión `0.4.1`, sin bump).
- **Commit funcional:** `c94188e57ed7cff055a80c5560ecca5c1bc3af4d` (`fix(chatsy): CS-FINAL-001 owner findings and OpenDesign integration`).
- **Commit documental:** el commit que incorpora estos cinco entregables en la rama `fix/cs-final-001-owner-findings` (worktree limpio al cierre).
- **Referencias protegidas:** sin cambios (ver `.context/verification/cs-final-001/evidence/protected-references.json`). Portable diario `cfdc9065…`, candidato CS-TASTE-003 `2a22bc3a…`, worktrees históricos y perfil del OWNER LIVE TRIAL no fueron modificados ni accedidos.

## 3. Estado individual de los ocho hallazgos

| ID | Prioridad | Estado final | Resumen |
| --- | --- | --- | --- |
| CS-OWNER-007 | P2 | **Corregido y verificado** | Notificaciones Vault mediante `ToastViewport` global, visibles arriba del diálogo, sin duplicados inline. |
| CS-OWNER-008 | P2 | **Corregido y verificado** | OpenDesign recuperado del historial validado, catálogo/icono/logotipo, seeder deduplicado, credenciales configurables y persistentes. |
| CS-OWNER-009 | P1 | **Corregido y verificado (determinístico + simulado); pendiente confirmación con modelo real** | Multi-operación TASTE, resultados autoritativos, `already_applied`, éxito parcial, replay idempotente y clarificación con opciones numeradas. |
| CS-OWNER-010 | P3 | **Corregido y verificado** | Estados de memoria traducidos en UI; valores internos sin cambios. |
| CS-OWNER-011 | P3 | **Corregido y verificado** | Mensajes vacíos específicos por sección. |
| CS-OWNER-012 | P3 | **Corregido y verificado** | Etiquetas comprensibles con clave técnica en detalle expandible. |
| CS-OWNER-013 | P2 | **Comportamiento deliberado; pendiente decisión de OWNER/COMMAND** | Tombstone bloquea por fingerprint o por slot/ámbito; privacidad priorizada; semántica no modificada. |
| CS-OWNER-014 | P3 | **Corregido y verificado** | Casilla de privacidad es consentimiento opcional no bloqueante; interfaz aclarada y probada. |

## 4. Detalle por hallazgo

### CS-OWNER-007 — Notificaciones visibles del Credential Vault

- **Evidencia original:** el mensaje de éxito al exportar/regenerar la Recovery Key aparecía al final de un panel desplazable; el propietario debía desplazarse para saber si había funcionado.
- **Causa identificada:** los resultados y errores se guardaban en estados locales `notice`/`error` renderizados al pie del panel, dentro del área con scroll, en lugar de usar la infraestructura global de notificaciones.
- **Archivos modificados:** `src/renderer/components/credentials/CredentialVaultPanel.tsx`, `src/renderer/components/credentials/__tests__/CredentialVaultPanel.test.tsx`.
- **Corrección implementada:** se eliminó el render inline de `notice`/`error` y se enrutaron las confirmaciones y errores al servicio existente `@renderer/services/toast` (`ToastViewport` compartido). El éxito solo se emite después de confirmar la operación (por ejemplo, exportación cancelada no muestra éxito); los errores usan `toast.error`; no se incluyen secretos en mensajes ni logs; no se modificó la arquitectura criptográfica del Vault.
- **Pruebas ejecutadas:** `CredentialVaultPanel.test.tsx` (10 pruebas) y E2E empaquetado real (creación, copiar, regenerar y error de contraseña).
- **Resultado:** 10/10 UI y E2E 12/12 PASS. Los cuatro toasts aparecieron en el `ToastViewport` fijo (`x=484,y=20`, encima del diálogo), fuera del panel, con `topElementInsideToast=true` e `inlineNotifications=0`. El error de contraseña mostró toast `role="alert"` visible. La exportación cancelada no reporta éxito y el respaldo/restauración cifrados muestran notificación.
- **Limitaciones:** el diálogo modal de Radix marca el subárbol externo como `aria-hidden` mientras está abierto; el toast es visualmente visible y está en la capa superior, pero no se anunciaría a lectores de pantalla hasta cerrar el diálogo. No se cambió la infraestructura global de diálogos.
- **Riesgo de regresión:** bajo; se reutilizó el sistema global de toast y se actualizaron las pruebas del panel. El único cambio de comportamiento es que los avisos ya no viven al pie del panel.
- **Estado final:** **Corregido y verificado.**

### CS-OWNER-008 — Integración predeterminada de OpenDesign

- **Evidencia original:** OpenDesign no aparecía en el catálogo predeterminado de proveedores del candidato portable.
- **Causa identificada:** la integración de OpenDesign existió en el historial de CHATSY (commit `e58c245e3f`, misión 027) con proveedor, modelo verificado, icono oficial y seeder, pero no estaba presente en el catálogo actual de `@cherrystudio/provider-registry` ni en los iconos de proveedor.
- **Archivos modificados:** `packages/provider-registry/src/providers/opendesign.ts`, `packages/provider-registry/src/providers/index.ts`, `packages/provider-registry/data/providers.json`, `packages/provider-registry/data/provider-models.json`, `packages/ui/icons/providers/light/opendesign.svg`, `packages/ui/src/components/icons/providers/opendesign/*`, `catalog.ts`, `index.ts`, `loaders.ts`, `meta-catalog.ts`, `src/shared/data/presets/opendesign.ts`, `src/main/data/db/seeding/seeders/presetProviderSeeder.ts`, `presetProviderSeeder.test.ts`, `src/renderer/i18n/label.ts`, los 19 archivos de locales (`provider.opendesign`), `scripts/chatsy/check-providers.mjs`.
- **Corrección implementada:** se recuperó la integración histórica validada (base `https://amr-link.open-design.ai/v1`, modelo `deepseek-v4.1-flash-1214` con ID canónico `deepseek-v4-1-flash`, compatible con `openai-chat-completions`) en lugar de inventar endpoints o protocolos. Se añadió el proveedor al catálogo/JSON, su icono oficial histórico, la etiqueta i18n en 19 idiomas y la deduplicación en el seeder: si ya existe un proveedor custom con nombre OpenDesign o con `baseUrl` compatible, no se duplica la entrada de fábrica. Se normalizaron únicamente los hashes de versión del catálogo; el pre-commit de formato del repo normalizó además el formato de `providers.json` (sin cambios semánticos ajenos). No se tocaron OpenRouter ni los proveedores LOCAL AI.
- **Pruebas ejecutadas:** `check-providers.mjs` OK (sin red ni credenciales); `presetProviderSeeder.test.ts` (9 pruebas, 3 nuevas de OpenDesign: seed de fábrica, deduplicación por nombre/endpoint); `vitest` de registro de proveedores (`catalog-source-sync`: 11/13, incluyendo verificación de payload/fuentes de OpenDesign; los 2 fallos son deriva preexistente `radeon-cloud`/`cherryin` ajena al cambio); E2E real portable: OpenDesign sembrado, OpenRouter y `ollama`/`lmstudio`/`local-embedding` presentes, clave API configurada desde la interfaz y persistida tras reiniciar.
- **Resultado:** PASS. En el E2E el proveedor `opendesign` existe con nombre `OpenDesign`, se abrió su detalle en Configuración → Servicio de modelos, se guardó una clave sintética desde la UI (`sk****etic`) y persistió tras reiniciar el portable. No se realizó ninguna solicitud real a OpenDesign ni se consumieron créditos.
- **Limitaciones:** no se ejercitó inferencia real contra OpenDesign en esta misión (prohibición de consumir créditos); la compatibilidad del servicio se sustenta en la implementación histórica previamente validada y en la verificación estructural/runtime actual. La configuración de modelos/credenciales reales y la comprobación de acceso corresponden al OWNER. Existen 2 fallos preexistentes de `catalog-source-sync` (índice `radeon-cloud`/`amd-tokenlab` y fila `cherryin`) no relacionados con OpenDesign.
- **Riesgo de regresión:** medio-bajo; el cambio es aditivo al catálogo y al seeder. La deduplicación evita duplicados para perfiles existentes. Se preservaron OpenRouter y LOCAL AI comprobados en runtime.
- **Estado final:** **Corregido y verificado (sin llamada real a OpenDesign por restricción de créditos).**

### CS-OWNER-009 — Comunicación veraz de operaciones TASTE (P1)

- **Evidencia original:** el propietario escribió «Recuerda que mi proyecto de pruebas se llama NEBULA-83 y que prefiero las respuestas en español». El modelo dijo guardar solo la preferencia y no poder guardar el proyecto. Después, peticiones individuales recibieron repetidamente `TASTE_MUTATION_NOT_AUTHORIZED`, pero la UI mostró `project.de_pruebas_se_llama_nebula_83` activo y una conversación nueva lo recuperó. En «Olvida eso», el modelo pidió elegir sin listar opciones y sin distinguir revocación de eliminación permanente.
- **Causa identificada (dos causas encadenadas):**
  1. `parseTasteMemoryIntent` producía **una sola** intención por mensaje. En el mensaje del propietario, `parseTarget` detectaba primero la preferencia de idioma y descartaba el contexto del proyecto, por lo que main solo aplicaba la preferencia y el modelo informaba correctamente que el proyecto no se había guardado en ese turno.
  2. En peticiones individuales posteriores, main sí aplicaba la memoria de forma determinista, pero `taste_memory` exigía que los argumentos del modelo coincidieran literalmente con la autorización (incluyendo destino/clave/tipo). Si el modelo omitía o infería mal esos campos, la herramienta devolvía `TASTE_MUTATION_NOT_AUTHORIZED` aunque la memoria ya estuviera persistida; el modelo reportaba el rechazo y contradecía el estado real visible en la UI. El prompt no marcaba de forma suficientemente imperativa que el resultado de main es autoritativo ni prohibía el replay redundante.
- **Archivos modificados:** `src/main/features/taste/memory/tasteMemoryIntent.ts`, `tasteMemoryOperations.ts`, `tasteMemoryResolution.ts`, `tasteMemoryEngine.ts` (comentario de política), `resolution/tasteResolver.ts`, `src/main/ai/tools/adapters/aiSdk/builtin/TasteMemoryTool.ts`, `aiSdk/context.ts`, `aiSdk/params/buildAgentParams.ts`, `conversation/tastePromptContext.ts`; pruebas `tasteMemoryFinal001.test.ts`, `tasteMemoryTool.test.ts`, `tastePromptContext.test.ts`.
- **Corrección implementada:**
  - `parseTasteMemoryIntents` divide solicitudes de remember compuestas por conjunciones (`y que…`, `and…`) en operaciones independientes con destino/contenido exactos; la frase del propietario genera dos operaciones (proyecto + preferencia).
  - `executeTasteMemoryTurn` ejecuta cada operación por separado, devuelve `operationResults`/`authorizations` y un resultado agregado con estado `applied`, `partial` o fallido. Los turnos múltiples conservan cada autorización exacta por operación/destino/contenido/valor/ámbito.
  - Se detecta `alreadyApplied` cuando una escritura/corrección idéntica ya estaba activa: se reporta como previamente aplicada y no se crea una revisión ni un duplicado.
  - El prompt envía todos los resultados individuales; instruye que el resultado de main es autoritativo, que no se debe repetir la llamada a `taste_memory`, que un error de herramienta no debe comunicarse como fallo si main ya aplicó la operación, y que en éxito parcial debe reportarse qué se aplicó y qué falló. Las solicitudes ambiguas indican presentar **todas** las coincidencias como opciones numeradas y distinguir revocación reversible de eliminación permanente.
  - `TasteMemoryTool` acepta múltiples autorizaciones y solo rellena **campos omitidos** desde la autorización exacta (nunca sobrescribe argumentos explícitos incorrectos ni relaja ámbito). Un replay válido sigue siendo idempotente; un argumento explícito distinto sigue rechazándose con `TASTE_MUTATION_NOT_AUTHORIZED` y añade la nota de que main ya aplicó la operación autorizada. Se preservaron todas las protecciones de CS-TASTE-002-A1.
- **Pruebas ejecutadas:** 10 escenarios obligatorios en `tasteMemoryFinal001.test.ts` (memoria individual, dos operaciones en un mensaje, escritura redundante, idempotencia, éxito parcial, rechazo no autorizado, ambigüedad con varias activas, corrección natural, revocación reversible y eliminación permanente), pruebas de replay/canonicalización multi-autorización en `tasteMemoryTool.test.ts`, pruebas de prompt parcial/ambigüedad en `tastePromptContext.test.ts`, suite TASTE completa **186/186** y Tool Gating **367/367**. E2E real con proveedor simulado tool-capable: la frase exacta del propietario mostró 2 operaciones en el prompt, main persistió proyecto y preferencia, el modelo llamó `taste_memory` con campos omitidos, la herramienta canonicalizó y devolvió `idempotent:true` sin duplicar; «Olvida eso» no mutó y el prompt incluyó opciones numeradas y distinción revocar/permanente; el turno parcial rechazó la contraseña sensible y reportó la preferencia como previamente aplicada sin duplicados.
- **Resultado:** PASS determinístico y E2E simulado; 0 errores de consola/página; las operaciones exactas quedaron activas una sola vez (`project.de_pruebas_se_llama_nebula_83`, `language=es-MX`, `employer=Northwind`). Ninguna prueba de seguridad A1 fue debilitada.
- **Limitaciones:** no se re-ejecutó con DeepSeek/OpenRouter real; la obediencia del modelo real a las nuevas instrucciones autoritativas y la presentación de opciones numeradas debe confirmarse en OWNER LIVE TRIAL. La aplicación no puede controlar el texto final del modelo, pero ahora recibe resultados deterministas inequívocos y el replay idempotente deja de producir rechazos contradictorios cuando omite metadatos internos.
- **Riesgo de regresión:** medio; se modificó el flujo central de TASTE. Mitigado con 186 pruebas (incluidas A1), 367 Tool Gating, E2E empaquetado y verificación de que flags/seguridad/almacenamiento no cambiaron.
- **Estado final:** **Corregido y verificado en determinista + proveedor simulado; pendiente confirmación con modelo real (OWNER).**

### CS-OWNER-010 — Traducción de estados de memoria

- **Evidencia original:** la interfaz es-MX mostraba `active`, `superseded`, `revoked`, `proposed`.
- **Causa identificada:** `MemoryRow` imprimía directamente `record.status` y no existían claves i18n para los estados.
- **Archivos modificados:** `src/renderer/components/TastePreferencesPanel.tsx`, los 19 locales, `src/renderer/components/__tests__/TastePreferencesPanel.test.tsx`.
- **Corrección implementada:** se añadieron claves `settings.taste.memoryStatus.*` con etiquetas es-MX (Activa, Superada, Revocada, Propuesta) y en-US/resto; el render usa la etiqueta traducida y conserva los valores internos `active/superseded/revoked/proposed` y el formato del almacenamiento.
- **Pruebas ejecutadas:** `TastePreferencesPanel.test.tsx`; suite renderer focalizada 42/42; E2E portable panel es-MX; `i18n:check` 8141/436 claves OK.
- **Resultado:** PASS. Panel real muestra «global · Activa»; los estados internos no cambian ni requieren migración.
- **Limitaciones:** ninguna funcional; otros idiomas usan fallback inglés para las etiquetas nuevas.
- **Riesgo de regresión:** bajo; cambio visual puro.
- **Estado final:** **Corregido y verificado.**

### CS-OWNER-011 — Mensajes incorrectos de listas vacías

- **Evidencia original:** la sección de candidatas mostraba «No hay memorias guardadas.» aunque existían memorias activas.
- **Causa identificada:** varias secciones compartían la misma clave genérica de estado vacío.
- **Archivos modificados:** `TastePreferencesPanel.tsx`, 19 locales, `TastePreferencesPanel.test.tsx`.
- **Corrección implementada:** claves específicas `preferencesEmpty`, `preferenceCandidatesEmpty`, `memoryCandidatesEmpty` y `memoryEmpty` («No hay memorias personales guardadas.» / «No hay candidatas de aprendizaje pendientes.» / «No hay candidatas de preferencia pendientes.» / «No hay preferencias activas.»), aplicadas a cada sección.
- **Pruebas ejecutadas:** test de panel vacío y con datos; E2E portable con memorias activas y candidatas vacías.
- **Resultado:** PASS. El panel real mostró memoria activa y «No hay candidatas de aprendizaje pendientes.» simultáneamente.
- **Limitaciones:** ninguna funcional.
- **Riesgo de regresión:** bajo.
- **Estado final:** **Corregido y verificado.**

### CS-OWNER-012 — Presentación de claves técnicas de memoria

- **Evidencia original:** la UI normal exponía `residence`, `employer`, `project.de_pruebas_se_llama_nebula_83`.
- **Causa identificada:** las filas imprimían directamente `record.key`/`preference.facet`.
- **Archivos modificados:** `TastePreferencesPanel.tsx`, 19 locales, `TastePreferencesPanel.test.tsx`.
- **Corrección implementada:** función de etiquetas amigables localizadas para claves conocidas y facetas (Residencia, Empresa, Profesión, Proyecto de pruebas, Idioma preferido, etc.) con humanización de respaldo; la clave técnica cruda queda oculta en un `<details>` expandible («Clave técnica: …») y sigue visible en edición/exportación. No se renombraron claves persistentes.
- **Pruebas ejecutadas:** `TastePreferencesPanel.test.tsx` (comprueba etiquetas, detalle expandible y clave cruda dentro del `<details>`); E2E portable + captura `09b-taste-panel-localized-scrolled.png`.
- **Resultado:** PASS. El panel real muestra «Proyecto de pruebas», «Idioma preferido», «Empresa» y claves técnicas solo en detalle/edición.
- **Limitaciones:** claves futuras desconocidas usan humanización automática, no traducción dedicada.
- **Riesgo de regresión:** bajo; no cambia almacenamiento, exportación ni API.
- **Estado final:** **Corregido y verificado.**

### CS-OWNER-013 — Alcance del tombstone (P2 sujeta a diagnóstico)

- **Evidencia original:** tras eliminar permanentemente Saltillo y su revisión histórica y activar aprendizaje automático, «Vivo en Saltillo», «Vivo en Guadalajara» y «Trabajo en Northwind» no generaron candidatas; tras desactivar el registro de proveedores, Northwind/Contoso sí generaron candidatas.
- **Causa identificada (confirmada en código y pruebas):** el diseño actual de privacidad de TASTE bloquea `proposeCandidate` cuando existe un tombstone que coincide por **fingerprint normalizado o por `kind + key + scope`** (`tasteMemoryEngine.ts`, mensaje `forgotten`); por ello una eliminación permanente de `residence` bloquea la propuesta automática de cualquier nueva residencia en ese ámbito, no solo la del contenido eliminado. Otras categorías (`employer`) no se bloquean; una solicitud explícita `remember` sí puede reactivar la escritura y limpia el tombstone del slot conforme a la política existente. No es un fallo del parser ni del proveedor. El comentario y las pruebas existentes confirman que la protección por slot es intencional y prioriza privacidad.
- **Archivos modificados:** únicamente pruebas deterministas y comentario de política en `src/main/features/taste/memory/tasteMemoryEngine.ts` y `src/main/features/taste/__tests__/tasteMemoryFinal001.test.ts`; **ninguna modificación semántica** al bloqueo.
- **Corrección implementada:** no se modificó la política por instrucción expresa de COMMAND/OWNER («la privacidad tiene prioridad sobre la conveniencia»; si existe bloqueo deliberado de categoría, documentarlo y presentar la decisión antes de cambiar semántica). Se documentó y codificó el comportamiento con pruebas.
- **Pruebas ejecutadas:** pruebas nuevas que cubren: dato eliminado idéntico bloqueado; variación normalizada bloqueada; dato nuevo en misma categoría/slot bloqueado; dato nuevo de otra categoría permitido y candidata generada; importación de sobre exportado antes de la eliminación bloqueada sin resurrección; persistencia del tombstone tras reiniciar el servicio; solicitud explícita de guardar de nuevo permitida según política existente. Sumadas a la suite TASTE 186/186.
- **Resultado:** PASS para la política vigente. El caso del propietario (Guadalajara sin candidata tras borrar residencia) queda explicado al 100 % por el bloqueo deliberado del slot `residence`.
- **Limitaciones / decisión pendiente:** si OWNER desea que el bloqueo automático se limite al contenido eliminado/fingerprint y permita candidatas nuevas en la misma categoría, se requiere decisión expresa de COMMAND/OWNER por ser un cambio de política de privacidad; NOVA no alteró esa semántica. La solicitud explícita `remember` sigue siendo la vía actual para reingresar una categoría eliminada.
- **Riesgo de regresión:** ninguno por no cambiar código; las pruebas blindan la política actual y evitan cambios accidentales.
- **Estado final:** **Comportamiento deliberado — pendiente de decisión de OWNER/COMMAND si se desea modificar el alcance del tombstone.**

### CS-OWNER-014 — Casilla de política de privacidad

- **Evidencia original:** en el primer arranque aparece una casilla de aceptación de privacidad que aparentemente no condiciona el acceso.
- **Causa identificada:** la casilla no es un requisito de acceso; es un **consentimiento afirmativo opcional** que registra `app.privacy.policy_version` si se marca. Al continuar sin marcarla, la app guarda `policy_version=''` y mantiene `data_collection.enabled=false` y telemetría desactivada; aun así la etiqueta anterior («He leído y acepto la Política de privacidad…») sugería obligatoriedad, generando un control aparentemente engañoso.
- **Archivos modificados:** `src/renderer/windows/main/onboarding/OnboardingPage.tsx`, 19 locales (`onboarding.privacy.accept_policy`, `onboarding.privacy.notice`, nueva `onboarding.privacy.optional_hint`), `OnboardingPage.test.tsx`.
- **Corrección implementada:** se aclaró que la aceptación es voluntaria/opcional: etiqueta accesible «Aceptar la Política de privacidad (opcional)», texto «Acepto voluntariamente la Política de privacidad» y aviso visible «Opcional: puedes continuar sin aceptarla. La recolección de datos y la telemetría permanecen desactivadas.». Se conservaron íntegros el enlace/aviso de privacidad, el registro de consentimiento y el comportamiento de no bloquear el acceso; no se eliminó ningún aviso legal.
- **Pruebas ejecutadas:** `OnboardingPage.test.tsx` (incluye la nueva expectativa de aviso opcional; 30 pruebas de onboarding dentro del conjunto renderer 42/42); E2E real en primer arranque del portable: casilla desmarcada, botón «Continuar sin configurar» habilitado, aviso opcional visible, `policy_version` permanece vacío y `data_collection.enabled=false` tras continuar.
- **Resultado:** PASS. `privacy={checkboxChecked:false, accessibleLabelOptional:true, hintVisible:true, privacyBefore:{policyVersion:"",dataCollection:false}, privacyAfter:{policyVersion:"",dataCollection:false}}`.
- **Limitaciones:** el texto del aviso en idiomas distintos de es-MX/en-US conserva la traducción previa; la nueva pista opcional usa fallback inglés en esos locales para mantener la paridad de claves.
- **Riesgo de regresión:** bajo; no cambia almacenamiento ni reglas de consentimiento, solo la presentación.
- **Estado final:** **Corregido y verificado.**

## 5. Resultados de pruebas (Fase C)

| Validación | Resultado | Evidencia |
| --- | --- | --- |
| Suite TASTE completa | **25 archivos / 186 pruebas PASS** | `logs/taste-suite-final.log`; `logs/focused-main-new-tests.log` (30/30 nuevos) |
| Suite Tool Gating | **2 archivos / 367 pruebas PASS** | `logs/tool-gating-final.log` |
| Credential Vault (main) | **3 archivos / 24 pruebas PASS** | `logs/vault-main-final.log` |
| Renderer focalizado (Vault panel, Taste panel, Onboarding) | **3 archivos / 42 pruebas PASS** | `logs/renderer-focused-final.log` |
| TypeScript | **PASS** (build oficial + typecheck) | `logs/typecheck.log`, `logs/portable-build.log` |
| i18n check | **OK** — 8141 claves renderer / 436 main; es-MX/es-ES completos | `logs/i18n-check.log` |
| Provider registry / agent presets | **OK** (`check-providers.mjs`) | `logs/providers-check.log` |
| Formato / lint (archivos modificados) | **PASS** (hooks oxfmt/oxlint) | `logs/functional-commit.log` |
| Build oficial + portable | **PASS**, payload 1403/1403, 14 marcadores prohibidos ausentes | `logs/portable-build.log` |
| E2E candidato portable real | **12/12 PASS**, 0 errores consola/página, sin huérfanos | `evidence/e2e/cs-final-001-e2e-report.json`, `logs/e2e.log` |
| Manifiesto de payload extraído | **1403/1403, 0 discrepancias** | `evidence/protected-references.json`, `tools/verify-evidence.cjs` |
| Provider catalog sync | 11/13; **2 fallos preexistentes** (`radeon-cloud`/`amd-tokenlab`, fila extra `cherryin`) ajenos a OpenDesign | `logs/catalog-source-sync.log` |

No se modificó la versión (`0.4.1`), no se creó release, no se hizo push/merge, no se tocó CHATSY CLOUD ni CHATSY HOME.

## 6. Candidato portable CS-FINAL-001

- **ZIP aislado del candidato:** `C:\Azuara\Chatsy Studio-FINAL-001\.context\verification\cs-final-001\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-FINAL-001-0.4.1-win-x64-portable.zip`
  - Tamaño: **449,580,172 bytes**
  - SHA-256: **`c98b1f9e02e38683c7db4286ecf76986990d4e6fb7ba675e0f9ee55634d18ad3`**
  - SHA-512: `576a588bcf17afae4d0c7e13ef3f04db8ecba2c36078cee32261f2b783173f916fa4ad11db4ff87f1db75073568a010f75be160fdfcb2ca1793d16d96524f302`
- **Artefacto de build:** `C:\Azuara\Chatsy Studio-FINAL-001\dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip` (mismo SHA-256; manifiestos `dist\SHA256SUMS-0.4.1.txt` / `SHA512SUMS-0.4.1.txt`).
- **Ejecutable validado (copia extraída y trasladada):** `...\evidence\e2e\portable final\candidato final con espacios\CHATSY STUDIO\CHATSY STUDIO.exe`
  - Tamaño: **251,082,752 bytes**
  - SHA-256: **`3b8b1a7aa31401b9832834ee9b74c74449dc40a333e975b80cbd2f945ff3d1b5`**
- **Versión:** 0.4.1 sin cambio; marcador `{format:1, product:"CHATSY STUDIO", distribution:"portable-zip"}`.
- **Integridad:** payload `1403/1403` verificado (0 discrepancias), build oficial exit 0, arranque real sin privilegios administrativos (Medium Integrity, Administradores deny-only).
- **No reemplaza:** portable diario (`cfdc9065…`) ni candidato CS-TASTE-003 (`2a22bc3a…`).

## 7. Limitaciones y riesgos abiertos

1. **CS-OWNER-009:** la confirmación con modelo real (OpenRouter/DeepSeek) sigue pendiente y corresponde al OWNER; la evidencia actual es determinista + proveedor simulado tool-capable + E2E empaquetado.
2. **CS-OWNER-013:** política de tombstone por slot deliberada; cualquier relajación requiere decisión de OWNER/COMMAND.
3. **OpenDesign:** no se probó inferencia real ni se consumieron créditos; integración recuperada del historial validado y verificada estructuralmente/runtime.
4. **Accesibilidad de toasts en diálogo modal:** visualmente visibles al frente, pero el subárbol de notificaciones queda `aria-hidden` por Radix mientras el diálogo está abierto.
5. **Deriva preexistente de catálogo:** `catalog-source-sync` mantiene 2 fallos ajenos (`radeon-cloud`/`amd-tokenlab`, `cherryin` extra).
6. **Perfil OWNER LIVE TRIAL:** no fue accedido ni modificado; cualquier prueba debe hacerse en copia/portable aislado.

## 8. Acción recomendada

1. Revisión de COMMAND de este informe y de la matriz de validación.
2. Decisión de OWNER sobre CS-OWNER-013 (mantener bloqueo por slot vs limitarlo a contenido/fingerprint).
3. Nuevo OWNER LIVE TRIAL con el ZIP CS-FINAL-001 (copia aislada, credenciales reales configuradas por el OWNER) para confirmar con OpenRouter/DeepSeek la comunicación de TASTE y el comportamiento de OpenDesign.
4. No integrar ni publicar hasta autorización de COMMAND.

**NOVA queda a la espera de instrucciones de CHATSY COMMAND.**
